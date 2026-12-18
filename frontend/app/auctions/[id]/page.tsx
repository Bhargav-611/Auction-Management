"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  FileText,
  Gavel,
  Lock,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import PublicHeader from "@/components/layout/PublicHeader";
import CountdownTimer from "@/components/auctions/CountdownTimer";
import LotMediaCarousel from "@/components/auctions/LotMediaCarousel";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Pagination from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  AuctionDetail,
  AuctionResultItem,
  AuthUser,
  BidItem,
  ParticipantItem,
  UploadedDocument,
  buyNow,
  getAuctionBids,
  getAuctionById,
  getAuctionResult,
  getCurrentUser,
  getMyParticipations,
  getStoredAccessToken,
  initiatePayment,
  joinAuction,
  openProtectedDocument,
  placeBid,
  updateProxyBidConfig,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { createAuctionSocket } from "@/lib/socket";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15";

function AuctionRoomContent() {
  const params = useParams<{ id: string }>();
  const auctionId = params?.id;
  const { toast } = useToast();

  const [auction, setAuction] = useState<AuctionDetail | null>(null);
  const [result, setResult] = useState<AuctionResultItem | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [participation, setParticipation] = useState<ParticipantItem | null>(null);
  const [bids, setBids] = useState<BidItem[]>([]);
  const [bidPage, setBidPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const seenBidIdsRef = useRef<Set<string>>(new Set());
  const canViewBidsRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  // Join form
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("ONLINE");
  const [joinProxyEnabled, setJoinProxyEnabled] = useState(false);
  const [joinMaxProxy, setJoinMaxProxy] = useState("");
  const [joinConfirmOpen, setJoinConfirmOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const [completingPayment, setCompletingPayment] = useState(false);

  // Bidding form
  const [bidAmount, setBidAmount] = useState("");
  const [bidConfirmOpen, setBidConfirmOpen] = useState(false);
  const [placingBid, setPlacingBid] = useState(false);
  const [buyNowConfirmOpen, setBuyNowConfirmOpen] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  // Proxy config form
  const [proxyEnabled, setProxyEnabled] = useState(false);
  const [proxyMaxPrice, setProxyMaxPrice] = useState("");
  const [savingProxy, setSavingProxy] = useState(false);

  const loadAuctionState = useCallback(async () => {
    if (!auctionId) return;
    setError(null);
    try {
      const aucRes = await getAuctionById(auctionId);
      const auc = aucRes.data || null;
      setAuction(auc);

      if (auc?.status === "COMPLETED") {
        getAuctionResult(auctionId)
          .then((r) => setResult(r.data || null))
          .catch(() => {});
      }

      if (getStoredAccessToken()) {
        try {
          const meRes = await getCurrentUser();
          const me = meRes.data || null;
          setUser(me);

          if (me && me.role === "USER") {
            const partsRes = await getMyParticipations();
            const found = (partsRes.data || []).find(
              (p) => String(p.auction_id) === String(auctionId)
            );
            setParticipation(found || null);
            if (found) {
              setProxyEnabled(Boolean(found.proxy_bidding_enabled));
              setProxyMaxPrice(found.max_proxy_bid_price ? String(found.max_proxy_bid_price) : "");
            }

            if (found || String(auc?.seller_id) === String(me.user_id)) {
              const bidsRes = await getAuctionBids(auctionId);
              const initialBids = bidsRes.data || [];
              seenBidIdsRef.current = new Set(
                initialBids.map((b) => String(b.bid_id))
              );
              setBids(initialBids);
            }
          } else if (me && me.role === "ADMIN") {
            const bidsRes = await getAuctionBids(auctionId);
            const initialBids = bidsRes.data || [];
            seenBidIdsRef.current = new Set(
              initialBids.map((b) => String(b.bid_id))
            );
            setBids(initialBids);
          }
        } catch {
          setUser(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load auction room.");
    } finally {
      setLoading(false);
    }
  }, [auctionId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadAuctionState();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadAuctionState]);

  // Real-time Socket.IO room subscription
  useEffect(() => {
    if (!auctionId) return;
    const socket = createAuctionSocket();

    socket.on("connect", () => {
      socket.emit("auction:join-room", { auctionId: Number(auctionId) });
      if (user) socket.emit("notification:subscribe");
    });

    socket.on(
      "bid:placed",
      (payload: {
        auction_id: string | number;
        bid_id: string | number;
        participant_id?: string | number;
        user_id?: string | number;
        bidder_username?: string;
        bid_amount: number;
        bid_type: "MANUAL" | "PROXY";
        bid_time: string;
      }) => {
        if (String(payload.auction_id) !== String(auctionId)) return;
        const bidKey = String(payload.bid_id);
        const alreadySeen = seenBidIdsRef.current.has(bidKey);
        seenBidIdsRef.current.add(bidKey);

        if (!alreadySeen) {
          setAuction((prev) =>
            prev
              ? {
                  ...prev,
                  highest_bid:
                    prev.auction_type === "Open-bid"
                      ? String(payload.bid_amount)
                      : prev.highest_bid,
                  bid_count: Number(prev.bid_count || 0) + 1,
                }
              : prev
          );
        }

        if (canViewBidsRef.current && payload.participant_id !== undefined) {
          const incomingBid: BidItem = {
            bid_id: payload.bid_id,
            auction_id: payload.auction_id,
            participant_id: payload.participant_id,
            user_id: payload.user_id,
            bidder_username: payload.bidder_username,
            bid_amount: String(payload.bid_amount),
            bid_type: payload.bid_type,
            bid_time: payload.bid_time,
          };
          setBids((prev) => {
            if (prev.some((b) => String(b.bid_id) === bidKey)) {
              return prev;
            }
            return [incomingBid, ...prev];
          });
        }
      }
    );

    socket.on(
      "bid:outbid",
      (payload: { auction_id: string | number; new_highest_bid: number }) => {
        if (String(payload.auction_id) !== String(auctionId)) return;
        toast({
          title: "You have been outbid",
          description: `New highest bid is ${formatCurrency(payload.new_highest_bid)}.`,
          variant: "warning",
        });
      }
    );

    socket.on(
      "auction:extended",
      (payload: { auction_id: string | number; end_time: string; extended_by_seconds: number }) => {
        if (String(payload.auction_id) !== String(auctionId)) return;
        setAuction((prev) => (prev ? { ...prev, end_time: payload.end_time } : prev));
        toast({
          title: "Anti-sniping extension",
          description: `Auction extended by ${payload.extended_by_seconds} seconds.`,
          variant: "info",
        });
      }
    );

    socket.on("auction:started", (payload: { auction_id: string | number }) => {
      if (String(payload.auction_id) !== String(auctionId)) return;
      toast({ title: "Auction is now LIVE", variant: "success" });
      void loadAuctionState();
    });

    socket.on("auction:ended", (payload: { auction_id: string | number; result_status: string }) => {
      if (String(payload.auction_id) !== String(auctionId)) return;
      toast({
        title: `Auction Ended (${payload.result_status})`,
        variant: payload.result_status === "SOLD" ? "success" : "info",
      });
      void loadAuctionState();
    });

    socket.on("auction:cancelled", (payload: { auction_id: string | number; reason?: string }) => {
      if (String(payload.auction_id) !== String(auctionId)) return;
      toast({
        title: "Auction Cancelled",
        description: payload.reason,
        variant: "error",
      });
      void loadAuctionState();
    });

    return () => {
      socket.emit("auction:leave-room", { auctionId: Number(auctionId) });
      socket.disconnect();
    };
  }, [auctionId, loadAuctionState, toast, user]);

  const minNextBid = useMemo(() => {
    if (!auction) return 0;
    const base = Number(auction.base_price);
    const inc = Number(auction.minimum_bid_increment || 0);
    if (auction.auction_type !== "Open-bid" || !auction.highest_bid) {
      return base;
    }
    const step = inc > 0 ? inc : 1;
    return Math.round((Number(auction.highest_bid) + step) * 100) / 100;
  }, [auction]);

  const effectiveBidAmount =
    bidAmount === "" ? (minNextBid > 0 ? String(minNextBid) : "") : bidAmount;

  const isSeller = Boolean(user && auction && String(user.user_id) === String(auction.seller_id));

  useEffect(() => {
    canViewBidsRef.current = Boolean(
      participation || isSeller || user?.role === "ADMIN"
    );
  }, [participation, isSeller, user]);
  const depositAmount = auction
    ? Math.round(
        ((Number(auction.base_price) * Number(auction.security_deposit_percentage || 0)) / 100) * 100
      ) / 100
    : 0;
  const entryFee = auction ? Number(auction.entry_fee || 0) : 0;
  const totalJoinDue = Math.round((depositAmount + entryFee) * 100) / 100;

  async function handleJoinConfirm() {
    if (!auction) return;
    setJoining(true);
    try {
      const res = await joinAuction(auction.auction_id, {
        accept_terms: true,
        payment_method: paymentMethod,
        confirm_payment: true,
        proxy_bidding_enabled: joinProxyEnabled,
        max_proxy_bid_price: joinProxyEnabled ? Number(joinMaxProxy) : null,
      });
      toast({
        title: res.message || "Participation confirmed",
        variant: "success",
      });
      setJoinConfirmOpen(false);
      await loadAuctionState();
    } catch (err) {
      toast({
        title: "Unable to join auction",
        description: err instanceof ApiError ? err.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setJoining(false);
    }
  }

  async function handleCompletePendingDeposit() {
    if (!auction) return;
    setCompletingPayment(true);
    try {
      if (depositAmount > 0) {
        await initiatePayment({
          transaction_type: "SECURITY_DEPOSIT",
          auction_id: Number(auction.auction_id),
          payment_method: "ONLINE",
          confirm_payment: true,
        });
      }
      if (entryFee > 0) {
        await initiatePayment({
          transaction_type: "ENTRY_FEE",
          auction_id: Number(auction.auction_id),
          payment_method: "ONLINE",
          confirm_payment: true,
        });
      }
      toast({ title: "Participation payment confirmed", variant: "success" });
      await loadAuctionState();
    } catch (err) {
      toast({
        title: "Payment failed",
        description: err instanceof ApiError ? err.message : "Unable to complete payment.",
        variant: "error",
      });
    } finally {
      setCompletingPayment(false);
    }
  }

  async function handlePlaceBidConfirm() {
    if (!auction) return;
    setPlacingBid(true);
    try {
      const res = await placeBid(auction.auction_id, Number(effectiveBidAmount));
      const placed = res.data;
      if (placed) {
        const bidKey = String(placed.bid_id);
        const alreadySeen = seenBidIdsRef.current.has(bidKey);
        seenBidIdsRef.current.add(bidKey);
        if (!alreadySeen) {
          setAuction((prev) =>
            prev
              ? {
                  ...prev,
                  highest_bid:
                    prev.auction_type === "Open-bid"
                      ? String(placed.bid_amount)
                      : prev.highest_bid,
                  bid_count: Number(prev.bid_count || 0) + 1,
                }
              : prev
          );
        }
        setBids((prev) => {
          if (prev.some((b) => String(b.bid_id) === bidKey)) {
            return prev;
          }
          return [placed, ...prev];
        });
      }
      toast({
        title: "Bid placed",
        description: `Your bid of ${formatCurrency(effectiveBidAmount)} was accepted.`,
        variant: "success",
      });
      setBidConfirmOpen(false);
      setBidAmount("");
    } catch (err) {
      toast({
        title: "Bid rejected",
        description: err instanceof ApiError ? err.message : "Could not place bid.",
        variant: "error",
      });
    } finally {
      setPlacingBid(false);
    }
  }

  async function handleBuyNowConfirm() {
    if (!auction) return;
    setBuyingNow(true);
    try {
      const res = await buyNow(auction.auction_id);
      toast({
        title: "Lot purchased via Buy Now",
        description: res.data?.order_id
          ? `Order #${res.data.order_id} created.`
          : "Proceed to Orders to complete remaining payment.",
        variant: "success",
      });
      setBuyNowConfirmOpen(false);
      await loadAuctionState();
    } catch (err) {
      toast({
        title: "Buy Now failed",
        description: err instanceof ApiError ? err.message : "Unable to purchase.",
        variant: "error",
      });
    } finally {
      setBuyingNow(false);
    }
  }

  async function handleSaveProxyConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!participation) return;
    setSavingProxy(true);
    try {
      await updateProxyBidConfig(participation.participant_id, {
        proxy_bidding_enabled: proxyEnabled,
        max_proxy_bid_price: proxyEnabled ? Number(proxyMaxPrice) : null,
      });
      toast({
        title: proxyEnabled ? "Proxy bidding enabled" : "Proxy bidding disabled",
        variant: "success",
      });
      await loadAuctionState();
    } catch (err) {
      toast({
        title: "Proxy update failed",
        description: err instanceof ApiError ? err.message : "Could not save proxy settings.",
        variant: "error",
      });
    } finally {
      setSavingProxy(false);
    }
  }

  const mediaDocs = (auction?.documents || []).filter((d) =>
    ["PRODUCT_IMAGE", "PRODUCT_VIDEO"].includes(d.document_type)
  );
  const expertCertDocs = (auction?.documents || []).filter(
    (d) => d.document_type === "EXPERT_VERIFICATION_REPORT"
  );
  const winnerId = result?.winner_user_id ?? auction?.winner_user_id ?? null;
  const isWinner = Boolean(
    user &&
      winnerId &&
      String(winnerId) === String(user.user_id) &&
      (result ? result.result_status === "SOLD" : auction?.status === "COMPLETED")
  );
  const canViewRestrictedDocs = Boolean(
    isWinner || isSeller || user?.role === "ADMIN"
  );
  const restrictedOtherDocs = canViewRestrictedDocs
    ? (auction?.documents || []).filter(
        (d) =>
          ![
            "PRODUCT_IMAGE",
            "PRODUCT_VIDEO",
            "EXPERT_VERIFICATION_REPORT",
          ].includes(d.document_type)
      )
    : [];

  function handleInspectDocument(doc: UploadedDocument) {
    const isPublicDisplayAsset =
      ["PRODUCT_IMAGE", "PRODUCT_VIDEO", "EXPERT_VERIFICATION_REPORT"].includes(
        doc.document_type
      ) &&
      Boolean(
        doc.document_link &&
          (doc.document_link.startsWith("http://") ||
            doc.document_link.startsWith("https://")) &&
          doc.storage_type !== "CLOUDINARY_PRIVATE"
      );
    if (isPublicDisplayAsset && doc.document_link) {
      window.open(doc.document_link, "_blank", "noopener,noreferrer");
      return;
    }
    void openProtectedDocument(doc.document_id).catch((err) => {
      toast({
        title: "Unable to open document",
        description: err instanceof Error ? err.message : "Sign in required.",
        variant: "error",
      });
    });
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <PublicHeader />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Link
          href="/auctions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalogue
        </Link>

        {loading ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-96 lg:col-span-2" />
            <Skeleton className="h-96" />
          </div>
        ) : error || !auction ? (
          <Card className="mt-6 p-8 text-center">
            <p className="text-sm text-[var(--color-error)]">
              {error || "Auction not found."}
            </p>
          </Card>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* Left Column: Lot Details, Media, Provenance & Bid Feed */}
            <div className="space-y-6 lg:col-span-7">
              <Card className="overflow-hidden">
                <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={auction.status} />
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)]">
                        {auction.auction_type}
                      </span>
                      <span className="text-xs text-[var(--color-text-secondary)]">
                        {auction.category_name} · {auction.condition}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)] tabular-nums">
                      <Users className="h-3.5 w-3.5" />
                      {auction.participant_count} participants
                    </span>
                  </div>

                  <h1 className="mt-3 font-serif text-2xl font-semibold text-[var(--color-primary)] sm:text-3xl">
                    {auction.title}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    Lot #{auction.auction_id}
                    {auction.brand ? ` · Brand: ${auction.brand}` : ""}
                    {auction.serial_number ? ` · Serial: ${auction.serial_number}` : ""}
                    {` · Consignor: @${auction.seller_username}`}
                  </p>
                </div>

                {/* Lot Media */}
                <div className="p-5">
                  <LotMediaCarousel
                    mediaDocs={mediaDocs}
                    onInspect={handleInspectDocument}
                  />

                  <div className="mt-5">
                    <h2 className="text-sm font-semibold text-[var(--color-text)]">
                      Lot Description
                    </h2>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-secondary)]">
                      {auction.description}
                    </p>
                  </div>

                  {expertCertDocs.length > 0 && (
                    <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                      <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                        Expert Verification Certificate
                      </h3>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {expertCertDocs.map((doc) => (
                          <button
                            key={doc.document_id}
                            type="button"
                            onClick={() => handleInspectDocument(doc)}
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-success)]" />
                            {doc.document_label || "Expert Verification Report"}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {canViewRestrictedDocs && restrictedOtherDocs.length > 0 && (
                    <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                          {isWinner
                            ? "Winner Provenance & Ownership Documents"
                            : "Private Provenance Documents (Consignor / Admin)"}
                        </h3>
                        {isWinner && <StatusBadge status="APPROVED" label="Winner Access" />}
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {restrictedOtherDocs.map((doc) => (
                          <button
                            key={doc.document_id}
                            type="button"
                            onClick={() => handleInspectDocument(doc)}
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
                          >
                            <FileText className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                            {doc.document_label || doc.document_type.replace(/_/g, " ")}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Card>

              {/* Specialist Provenance Report */}
              <Card className="p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-success-bg)] text-[var(--color-success)]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[var(--color-text)]">
                        Independent Expert Verification
                      </h2>
                      <StatusBadge status={auction.expert_decision || "APPROVED"} />
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                      Appraised by {auction.expert_name || "Accredited Specialist"}
                    </p>
                    {auction.estimated_min_price && auction.estimated_max_price && (
                      <p className="mt-2 text-sm font-semibold text-[var(--color-primary)] tabular-nums">
                        Estimated Valuation: {formatCurrency(auction.estimated_min_price)} –{" "}
                        {formatCurrency(auction.estimated_max_price)}
                      </p>
                    )}
                    {auction.verification_remarks && (
                      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
                        {auction.verification_remarks}
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Live Bid History */}
              {(participation || isSeller || user?.role === "ADMIN" || auction.status === "COMPLETED") && (
                <Card className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-[var(--color-text)]">
                      Bid History ({auction.bid_count})
                    </h2>
                    {auction.auction_type !== "Open-bid" && auction.status !== "COMPLETED" && (
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
                        <Lock className="h-3 w-3" />
                        Sealed until completion
                      </span>
                    )}
                  </div>
                  {bids.length === 0 ? (
                    <div className="p-5 text-sm text-[var(--color-text-secondary)]">
                      No bids recorded yet.
                    </div>
                  ) : (
                    <>
                      {(() => {
                        const pageSize = 10;
                        const totalPages = Math.max(1, Math.ceil(bids.length / pageSize));
                        const safePage = Math.min(bidPage, totalPages);
                        const pageBids = bids.slice(
                          (safePage - 1) * pageSize,
                          safePage * pageSize
                        );
                        return (
                          <>
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                                <thead>
                                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                                    <th className="px-5 py-2.5">Bidder</th>
                                    <th className="px-5 py-2.5">Type</th>
                                    <th className="px-5 py-2.5">Amount</th>
                                    <th className="px-5 py-2.5 text-right">Time</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--color-border)]">
                                  {pageBids.map((b, idx) => (
                                    <tr
                                      key={b.bid_id}
                                      className={
                                        safePage === 1 && idx === 0
                                          ? "bg-[var(--color-accent-soft)]/50"
                                          : ""
                                      }
                                    >
                                      <td className="px-5 py-2.5 font-medium text-[var(--color-text)]">
                                        @{b.bidder_username || `Participant #${b.participant_id}`}
                                      </td>
                                      <td className="px-5 py-2.5 text-xs text-[var(--color-text-secondary)]">
                                        {b.bid_type}
                                      </td>
                                      <td className="px-5 py-2.5 font-semibold tabular-nums text-[var(--color-primary)]">
                                        {formatCurrency(b.bid_amount)}
                                      </td>
                                      <td className="px-5 py-2.5 text-right text-xs text-[var(--color-text-secondary)]">
                                        {formatDateTime(b.bid_time)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <Pagination
                              page={safePage}
                              pageSize={pageSize}
                              totalItems={bids.length}
                              onPageChange={setBidPage}
                            />
                          </>
                        );
                      })()}
                    </>
                  )}
                </Card>
              )}
            </div>

            {/* Right Column: Live Price Box, Rules, Participation & Bidding */}
            <div className="space-y-5 lg:col-span-5">
              {/* Live Status & Price Summary */}
              <Card className="p-5">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-4">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                      {auction.status === "UPCOMING"
                        ? "Auction Opens In"
                        : auction.status === "LIVE"
                          ? "Time Remaining"
                          : "Auction Status"}
                    </p>
                    {auction.status === "UPCOMING" || auction.status === "LIVE" ? (
                      <CountdownTimer
                        targetTime={
                          auction.status === "UPCOMING" ? auction.start_time : auction.end_time
                        }
                        expiredLabel={auction.status === "UPCOMING" ? "Opening..." : "Closing..."}
                        className="mt-1 text-xl font-semibold text-[var(--color-primary)]"
                      />
                    ) : (
                      <div className="mt-1">
                        <StatusBadge
                          status={result?.result_status === "UNSOLD" ? "UNSOLD" : auction.status}
                        />
                      </div>
                    )}
                  </div>
                  <div className="text-right text-xs text-[var(--color-text-secondary)]">
                    <p>Start: {formatDateTime(auction.start_time)}</p>
                    <p className="mt-0.5">End: {formatDateTime(auction.end_time)}</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[var(--color-text-secondary)] uppercase">
                      {auction.auction_type !== "Open-bid" && auction.status !== "COMPLETED"
                        ? "Base Reserve"
                        : auction.highest_bid
                          ? "Current Highest Bid"
                          : "Base Price"}
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-[var(--color-primary)] tabular-nums">
                      {auction.auction_type !== "Open-bid" && auction.status !== "COMPLETED"
                        ? formatCurrency(auction.base_price)
                        : formatCurrency(auction.highest_bid || auction.base_price)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--color-text-secondary)] uppercase">
                      Bid Increment
                    </p>
                    <p className="mt-1 text-lg font-medium text-[var(--color-text)] tabular-nums">
                      {formatCurrency(auction.minimum_bid_increment)}
                    </p>
                  </div>
                </div>

                {/* Rules Grid */}
                <dl className="mt-4 grid grid-cols-2 gap-y-2 border-t border-[var(--color-border)] pt-4 text-xs">
                  <dt className="text-[var(--color-text-secondary)]">Base Price</dt>
                  <dd className="text-right font-medium tabular-nums">{formatCurrency(auction.base_price)}</dd>

                  <dt className="text-[var(--color-text-secondary)]">Security Deposit</dt>
                  <dd className="text-right font-medium tabular-nums">
                    {auction.security_deposit_percentage}% ({formatCurrency(depositAmount)})
                  </dd>

                  <dt className="text-[var(--color-text-secondary)]">Entry Fee</dt>
                  <dd className="text-right font-medium tabular-nums">{formatCurrency(entryFee)}</dd>

                  <dt className="text-[var(--color-text-secondary)]">Proxy Bidding</dt>
                  <dd className="text-right font-medium">
                    {auction.proxy_bidding_enabled ? "Supported" : "Disabled"}
                  </dd>

                  <dt className="text-[var(--color-text-secondary)]">Anti-Sniping</dt>
                  <dd className="text-right font-medium">
                    {auction.anti_sniping_enabled
                      ? `Last ${auction.anti_sniping_seconds || 30}s (+${auction.extending_seconds || 120}s)`
                      : "Disabled"}
                  </dd>

                  {auction.maximum_bid_limit && (
                    <>
                      <dt className="text-[var(--color-text-secondary)]">Max Bid Cap</dt>
                      <dd className="text-right font-medium tabular-nums">
                        {formatCurrency(auction.maximum_bid_limit)}
                      </dd>
                    </>
                  )}
                </dl>
              </Card>

              {/* Result Box for Completed Auction */}
              {auction.status === "COMPLETED" && result && (
                <Card className="p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--color-text)]">
                      Final Auction Result
                    </h2>
                    <StatusBadge status={result.result_status} />
                  </div>
                  {result.result_status === "SOLD" ? (
                    <div className="mt-3 space-y-2 text-sm">
                      <p className="text-lg font-semibold text-[var(--color-success)] tabular-nums">
                        Hammer Price: {formatCurrency(result.sale_price)}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        Method: {result.sale_method}
                        {result.winner_username ? ` · Winner: @${result.winner_username}` : ""}
                      </p>
                      {user &&
                        result.winner_user_id &&
                        String(user.user_id) === String(result.winner_user_id) && (
                          <div className="mt-3 rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-3 text-xs text-[var(--color-success)]">
                            <p className="font-semibold">
                              Congratulations! Complete remaining order payment in Orders.
                            </p>
                            <Link
                              href="/orders?tab=purchase"
                              className="mt-2 inline-flex font-semibold underline"
                            >
                              Go to Purchase Orders →
                            </Link>
                          </div>
                        )}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                      This lot closed unsold. Security deposits were refunded to participants.
                    </p>
                  )}
                </Card>
              )}

              {/* Cancelled Banner */}
              {auction.status === "CANCELLED" && (
                <Card className="border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-5">
                  <p className="text-sm font-semibold text-[var(--color-error)]">
                    Auction Cancelled
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-text)]">
                    {auction.cancellation_reason || "Deposits have been refunded to all participants."}
                  </p>
                </Card>
              )}

              {/* Authentication / KYC / Seller Gates */}
              {!user ? (
                <Card className="p-5">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    Sign In to Participate
                  </h2>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    KYC verification and auction registration are required before placing bids.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <Link
                      href="/auth?mode=login"
                      className="inline-flex min-h-[40px] items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-text-inverse)]"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/auth?mode=register"
                      className="inline-flex min-h-[40px] items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)]"
                    >
                      Create Account
                    </Link>
                  </div>
                </Card>
              ) : isSeller ? (
                <Card className="p-5">
                  <p className="text-sm font-semibold text-[var(--color-primary)]">
                    Consignor View
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    Sellers cannot bid on their own lot. Manage publishing, cancellation, or sales from your Seller workspace.
                  </p>
                  <Link
                    href="/seller/auctions"
                    className="mt-3 inline-flex text-xs font-medium text-[var(--color-primary)] underline"
                  >
                    Manage My Auctions →
                  </Link>
                </Card>
              ) : user.role === "USER" && user.kyc_status !== "APPROVED" ? (
                <Card className="border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-5">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        KYC Verification Required
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Your KYC status is {user.kyc_status.replace(/_/g, " ")}. Complete KYC approval to register for auctions.
                      </p>
                      <Link
                        href="/kyc"
                        className="mt-2 inline-flex text-xs font-semibold text-[var(--color-primary)] underline"
                      >
                        Go to KYC Verification →
                      </Link>
                    </div>
                  </div>
                </Card>
              ) : user.role === "USER" ? (
                <>
                  {/* Join Upcoming Auction Panel */}
                  {auction.status === "UPCOMING" && !participation && (
                    <Card className="p-5">
                      <h2 className="text-sm font-semibold text-[var(--color-text)]">
                        Register to Participate
                      </h2>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Registration closes when the auction starts. Ensure you have at least one saved delivery address.
                      </p>

                      <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs">
                        <div className="flex justify-between">
                          <span>Security Deposit (Refundable Escrow)</span>
                          <span className="font-medium tabular-nums">{formatCurrency(depositAmount)}</span>
                        </div>
                        <div className="mt-1 flex justify-between">
                          <span>Entry Fee</span>
                          <span className="font-medium tabular-nums">{formatCurrency(entryFee)}</span>
                        </div>
                        <div className="mt-2 flex justify-between border-t border-[var(--color-border)] pt-2 font-semibold text-[var(--color-primary)]">
                          <span>Combined Total Due</span>
                          <span className="tabular-nums">{formatCurrency(totalJoinDue)}</span>
                        </div>
                      </div>

                      <div className="mt-4 space-y-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                            Payment Method
                          </label>
                          <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="ONLINE">Online Escrow Gateway</option>
                            <option value="UPI">UPI</option>
                            <option value="CARD">Debit / Credit Card</option>
                            <option value="NETBANKING">Net Banking</option>
                          </select>
                        </div>

                        {auction.proxy_bidding_enabled && auction.auction_type === "Open-bid" && (
                          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3">
                            <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)]">
                              <input
                                type="checkbox"
                                checked={joinProxyEnabled}
                                onChange={(e) => setJoinProxyEnabled(e.target.checked)}
                              />
                              Enable automatic proxy bidding
                            </label>
                            {joinProxyEnabled && (
                              <div className="mt-2.5">
                                <label className="mb-1 block text-xs text-[var(--color-text-secondary)]">
                                  Maximum Proxy Bid Limit
                                </label>
                                <input
                                  type="number"
                                  min={auction.base_price}
                                  step="0.01"
                                  value={joinMaxProxy}
                                  onChange={(e) => setJoinMaxProxy(e.target.value)}
                                  placeholder={`At least ${auction.base_price}`}
                                  className={INPUT_CLASS}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        <label className="flex items-start gap-2 text-xs text-[var(--color-text-secondary)]">
                          <input
                            type="checkbox"
                            checked={acceptTerms}
                            onChange={(e) => setAcceptTerms(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            I accept the auction terms, security deposit escrow policy, and winner payment deadline ({auction.payment_deadline_hours || 48} hours).
                          </span>
                        </label>

                        <Button
                          type="button"
                          variant="primary"
                          className="w-full"
                          disabled={
                            !acceptTerms ||
                            (joinProxyEnabled && (!joinMaxProxy || Number(joinMaxProxy) <= 0))
                          }
                          onClick={() => setJoinConfirmOpen(true)}
                        >
                          Pay &amp; Join Auction ({formatCurrency(totalJoinDue)})
                        </Button>
                      </div>
                    </Card>
                  )}

                  {/* Pending Deposit Confirmation */}
                  {participation && participation.status === "PENDING" && (
                    <Card className="border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-5">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        Participation Payment Pending
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Complete your escrow payment to activate bidding access.
                      </p>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        className="mt-3"
                        loading={completingPayment}
                        onClick={handleCompletePendingDeposit}
                      >
                        Complete Payment Now
                      </Button>
                    </Card>
                  )}

                  {/* Live Bidding Console for Active Participant */}
                  {auction.status === "LIVE" && !participation && (
                    <Card className="p-5">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        Registration Closed
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        New participants cannot join after the auction has started.
                      </p>
                    </Card>
                  )}

                  {auction.status === "LIVE" && participation?.status === "ACTIVE" && (
                    <Card className="p-5">
                      <div className="flex items-center justify-between">
                        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                          <Gavel className="h-4 w-4 text-[var(--color-accent)]" />
                          Place Your Bid
                        </h2>
                        <StatusBadge status="ACTIVE" label="Eligible Bidder" />
                      </div>

                      <div className="mt-3 space-y-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                            Bid Amount (Min: {formatCurrency(minNextBid)})
                          </label>
                          <input
                            type="number"
                            min={minNextBid}
                            step="0.01"
                            value={effectiveBidAmount}
                            onChange={(e) => setBidAmount(e.target.value)}
                            className={`${INPUT_CLASS} tabular-nums font-semibold`}
                          />
                        </div>

                        {auction.auction_type === "Open-bid" && (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setBidAmount(String(minNextBid))}
                            >
                              Min ({formatCurrency(minNextBid)})
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                setBidAmount(
                                  String(
                                    minNextBid +
                                      Math.max(1, Number(auction.minimum_bid_increment || 0))
                                  )
                                )
                              }
                            >
                              +1 Step
                            </Button>
                          </div>
                        )}

                        <Button
                          type="button"
                          variant="primary"
                          className="w-full"
                          disabled={!effectiveBidAmount || Number(effectiveBidAmount) <= 0}
                          onClick={() => setBidConfirmOpen(true)}
                        >
                          Submit Bid ({formatCurrency(effectiveBidAmount || 0)})
                        </Button>

                        {auction.buy_now_enabled && auction.buy_now_price && (
                          <div className="border-t border-[var(--color-border)] pt-3">
                            <Button
                              type="button"
                              variant="accent"
                              className="w-full"
                              onClick={() => setBuyNowConfirmOpen(true)}
                            >
                              <Zap className="h-4 w-4" />
                              Buy Now for {formatCurrency(auction.buy_now_price)}
                            </Button>
                          </div>
                        )}
                      </div>
                    </Card>
                  )}

                  {/* Proxy Bidding Panel */}
                  {participation?.status === "ACTIVE" &&
                    auction.proxy_bidding_enabled &&
                    auction.auction_type === "Open-bid" &&
                    (auction.status === "UPCOMING" || auction.status === "LIVE") && (
                      <Card className="p-5">
                        <div className="flex items-center justify-between">
                          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                            <Bot className="h-4 w-4 text-[var(--color-accent)]" />
                            Automatic Proxy Bidding
                          </h2>
                          <StatusBadge
                            status={participation.proxy_bidding_enabled ? "ACTIVE" : "DRAFT"}
                            label={participation.proxy_bidding_enabled ? "Enabled" : "Off"}
                          />
                        </div>
                        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                          Automatically bids in minimum increments up to your confidential ceiling.
                        </p>

                        <form onSubmit={handleSaveProxyConfig} className="mt-3 space-y-3">
                          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)]">
                            <input
                              type="checkbox"
                              checked={proxyEnabled}
                              onChange={(e) => setProxyEnabled(e.target.checked)}
                            />
                            Enable automated proxy bidding
                          </label>
                          {proxyEnabled && (
                            <div>
                              <label className="mb-1 block text-xs text-[var(--color-text-secondary)]">
                                Maximum Proxy Limit
                              </label>
                              <input
                                type="number"
                                min={auction.base_price}
                                step="0.01"
                                required
                                value={proxyMaxPrice}
                                onChange={(e) => setProxyMaxPrice(e.target.value)}
                                className={`${INPUT_CLASS} tabular-nums`}
                              />
                            </div>
                          )}
                          <Button
                            type="submit"
                            variant="secondary"
                            size="sm"
                            loading={savingProxy}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Save Proxy Settings
                          </Button>
                        </form>
                      </Card>
                    )}
                </>
              ) : null}
            </div>
          </div>
        )}
      </main>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={joinConfirmOpen}
        onClose={() => setJoinConfirmOpen(false)}
        onConfirm={handleJoinConfirm}
        loading={joining}
        title="Confirm Auction Registration"
        description={
          <span>
            You are joining <strong>{auction?.title}</strong> and authorizing a combined payment of{" "}
            <strong className="tabular-nums">{formatCurrency(totalJoinDue)}</strong> (escrow security deposit + entry fee).
          </span>
        }
        confirmLabel="Pay & Register"
        variant="primary"
      />

      <ConfirmDialog
        open={bidConfirmOpen}
        onClose={() => setBidConfirmOpen(false)}
        onConfirm={handlePlaceBidConfirm}
        loading={placingBid}
        title="Confirm Binding Bid"
        description={
          <span>
            Are you sure you want to place a binding bid of{" "}
            <strong className="tabular-nums">{formatCurrency(effectiveBidAmount)}</strong> on{" "}
            <strong>{auction?.title}</strong>?
          </span>
        }
        confirmLabel="Place Bid"
        variant="primary"
      />

      <ConfirmDialog
        open={buyNowConfirmOpen}
        onClose={() => setBuyNowConfirmOpen(false)}
        onConfirm={handleBuyNowConfirm}
        loading={buyingNow}
        title="Confirm Instant Buy Now"
        description={
          <span>
            Purchasing immediately at{" "}
            <strong className="tabular-nums">{formatCurrency(auction?.buy_now_price)}</strong> will close this auction and generate your purchase order. This action cannot be undone.
          </span>
        }
        confirmLabel="Confirm Buy Now"
        variant="accent"
      />
    </div>
  );
}

export default function AuctionRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <div className="mx-auto max-w-7xl">
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      }
    >
      <AuctionRoomContent />
    </Suspense>
  );
}
