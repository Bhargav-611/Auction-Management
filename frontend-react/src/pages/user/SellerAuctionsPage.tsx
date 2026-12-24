import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  ExternalLink,
  Gavel,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Users,
} from "lucide-react";
import {
  ApiError,
  AuctionDetail,
  AuctionType,
  ParticipantItem,
  ProductItem,
  VerificationRequestItem,
  cancelAuction,
  createAuction,
  getAuctionParticipants,
  getMyAuctions,
  getMyProducts,
  getProductVerificationHistory,
  publishAuction,
  reauctionAuction,
  updateAuction,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import {
  formatCurrency,
  formatDateTime,
  toDatetimeLocalInput,
} from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface ApprovedLotOption {
  product: ProductItem;
  request: VerificationRequestItem;
}

function getDefaultAuctionWindow(): { start: string; end: string } {
  const now = Date.now();
  return {
    start: toDatetimeLocalInput(new Date(now + 2 * 60 * 60 * 1000)),
    end: toDatetimeLocalInput(new Date(now + 26 * 60 * 60 * 1000)),
  };
}

export default function SellerAuctionsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [auctions, setAuctions] = useState<Array<AuctionDetail & { product_title?: string }>>([]);
  const [approvedLots, setApprovedLots] = useState<ApprovedLotOption[]>([]);
  const [fetching, setFetching] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  // Create / edit draft auction modal
  const [createOpen, setCreateOpen] = useState(false);
  const [editingAuction, setEditingAuction] = useState<AuctionDetail | null>(null);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [auctionType, setAuctionType] = useState<AuctionType>("Open-bid");
  const [basePrice, setBasePrice] = useState("");
  const [minIncrement, setMinIncrement] = useState("100");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [proxyEnabled, setProxyEnabled] = useState(true);
  const [buyNowEnabled, setBuyNowEnabled] = useState(false);
  const [buyNowPrice, setBuyNowPrice] = useState("");
  const [antiSnipingEnabled, setAntiSnipingEnabled] = useState(true);
  const [depositPct, setDepositPct] = useState("10");
  const [entryFee, setEntryFee] = useState("0");
  const [creating, setCreating] = useState(false);

  // Publish confirm
  const [publishTarget, setPublishTarget] = useState<AuctionDetail | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<AuctionDetail | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // Reauction modal
  const [reauctionTarget, setReauctionTarget] = useState<AuctionDetail | null>(null);
  const [reStartTime, setReStartTime] = useState("");
  const [reEndTime, setReEndTime] = useState("");
  const [reBasePrice, setReBasePrice] = useState("");
  const [reauctioning, setReauctioning] = useState(false);

  // Participants modal
  const [participantsTarget, setParticipantsTarget] = useState<AuctionDetail | null>(null);
  const [participants, setParticipants] = useState<ParticipantItem[]>([]);
  const [loadingParts, setLoadingParts] = useState(false);

  const loadData = useCallback(async () => {
    if (!user || user.kyc_status !== "APPROVED") {
      setFetching(false);
      return;
    }
    setFetching(true);
    try {
      const [aucRes, prodRes] = await Promise.all([
        getMyAuctions(),
        getMyProducts({ status: "APPROVED" }),
      ]);
      const allMyAuctions = aucRes.data || [];
      setAuctions(
        statusFilter
          ? allMyAuctions.filter((a) => a.status === statusFilter)
          : allMyAuctions
      );

      const usedProductIds = new Set(allMyAuctions.map((a) => String(a.product_id)));
      const approvedProducts = (prodRes.data || []).filter(
        (prod) => prod.listed && !usedProductIds.has(String(prod.product_id))
      );
      const historyPairs = await Promise.all(
        approvedProducts.map(async (prod) => {
          try {
            const hRes = await getProductVerificationHistory(prod.product_id);
            const approvedReq = (hRes.data || []).find(
              (r) => r.expert_decision === "APPROVED"
            );
            return approvedReq ? { product: prod, request: approvedReq } : null;
          } catch {
            return null;
          }
        })
      );
      setApprovedLots(historyPairs.filter((x): x is ApprovedLotOption => x !== null));
    } catch (err) {
      toast({
        title: "Failed to load seller auctions",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [user, statusFilter, toast]);

  useEffect(() => {
    if (!user || user.kyc_status !== "APPROVED") return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadData]);

  function openCreateModal() {
    const win = getDefaultAuctionWindow();
    setEditingAuction(null);
    setSelectedProductId(
      approvedLots[0] ? String(approvedLots[0].product.product_id) : ""
    );
    setAuctionType("Open-bid");
    setBasePrice(
      approvedLots[0]?.request.estimated_min_price
        ? String(approvedLots[0].request.estimated_min_price)
        : ""
    );
    setMinIncrement("100");
    setStartTime(win.start);
    setEndTime(win.end);
    setProxyEnabled(true);
    setBuyNowEnabled(false);
    setBuyNowPrice("");
    setAntiSnipingEnabled(true);
    setDepositPct("10");
    setEntryFee("0");
    setCreateOpen(true);
  }

  function openEditModal(a: AuctionDetail) {
    setEditingAuction(a);
    setSelectedProductId(String(a.product_id));
    setAuctionType(a.auction_type);
    setBasePrice(String(a.base_price ?? ""));
    setMinIncrement(String(a.minimum_bid_increment ?? "0"));
    setStartTime(toDatetimeLocalInput(a.start_time));
    setEndTime(toDatetimeLocalInput(a.end_time));
    setProxyEnabled(Boolean(a.proxy_bidding_enabled));
    setBuyNowEnabled(Boolean(a.buy_now_enabled));
    setBuyNowPrice(a.buy_now_price ? String(a.buy_now_price) : "");
    setAntiSnipingEnabled(Boolean(a.anti_sniping_enabled));
    setDepositPct(String(a.security_deposit_percentage ?? "10"));
    setEntryFee(String(a.entry_fee ?? "0"));
    setCreateOpen(true);
  }

  async function handleSaveAuction(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAuction && !selectedProductId) {
      toast({
        title: "No verified lot selected",
        description: "Get a product approved by an expert before creating an auction.",
        variant: "warning",
      });
      return;
    }
    const isBuyNow = buyNowEnabled || auctionType === "Buy Now";
    const payload = {
      auction_type: auctionType,
      base_price: Number(basePrice),
      minimum_bid_increment: Number(minIncrement || 0),
      start_time: new Date(startTime).toISOString(),
      end_time: new Date(endTime).toISOString(),
      proxy_bidding_enabled: auctionType === "Open-bid" ? proxyEnabled : false,
      buy_now_enabled: isBuyNow,
      buy_now_price: isBuyNow ? Number(buyNowPrice) : null,
      anti_sniping_enabled: antiSnipingEnabled,
      security_deposit_percentage: Number(depositPct || 0),
      entry_fee: Number(entryFee || 0),
    };
    setCreating(true);
    try {
      if (editingAuction) {
        await updateAuction(editingAuction.auction_id, payload);
        toast({
          title: "Draft auction updated",
          description: "Your changes have been saved.",
          variant: "success",
        });
      } else {
        await createAuction({
          product_id: Number(selectedProductId),
          ...payload,
        });
        toast({
          title: "Draft auction created",
          description: "Publish it when ready to open bidder registration.",
          variant: "success",
        });
      }
      setCreateOpen(false);
      setEditingAuction(null);
      await loadData();
    } catch (err) {
      toast({
        title: editingAuction
          ? "Could not update auction"
          : "Could not create auction",
        description: err instanceof ApiError ? err.message : "Check auction parameters.",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmPublish() {
    if (!publishTarget) return;
    setPublishing(true);
    try {
      await publishAuction(publishTarget.auction_id);
      toast({
        title: "Auction published",
        description: "Now visible in the public catalogue for bidder registration.",
        variant: "success",
      });
      setPublishTarget(null);
      await loadData();
    } catch (err) {
      toast({
        title: "Publish failed",
        description: err instanceof ApiError ? err.message : "Check start/end times.",
        variant: "error",
      });
    } finally {
      setPublishing(false);
    }
  }

  async function handleCancelSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelAuction(cancelTarget.auction_id, cancelReason.trim());
      toast({
        title: "Auction cancelled",
        description: "Active participant deposits will be processed for refund.",
        variant: "info",
      });
      setCancelTarget(null);
      setCancelReason("");
      await loadData();
    } catch (err) {
      toast({
        title: "Cancellation failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setCancelling(false);
    }
  }

  function openReauction(a: AuctionDetail) {
    const win = getDefaultAuctionWindow();
    setReauctionTarget(a);
    setReStartTime(win.start);
    setReEndTime(win.end);
    setReBasePrice(a.base_price);
  }

  async function handleReauctionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reauctionTarget) return;
    setReauctioning(true);
    try {
      await reauctionAuction(reauctionTarget.auction_id, {
        start_time: new Date(reStartTime).toISOString(),
        end_time: new Date(reEndTime).toISOString(),
        base_price: reBasePrice ? Number(reBasePrice) : undefined,
      });
      toast({ title: "Re-auction scheduled", variant: "success" });
      setReauctionTarget(null);
      await loadData();
    } catch (err) {
      toast({
        title: "Re-auction failed",
        description: err instanceof ApiError ? err.message : "Check eligible window.",
        variant: "error",
      });
    } finally {
      setReauctioning(false);
    }
  }

  async function openParticipants(a: AuctionDetail) {
    setParticipantsTarget(a);
    setLoadingParts(true);
    try {
      const res = await getAuctionParticipants(a.auction_id);
      setParticipants(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load participants",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
      setParticipants([]);
    } finally {
      setLoadingParts(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Seller Auctions"
      pageSubtitle="Schedule auctions for verified products, monitor bidders and publish lots."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : user.kyc_status !== "APPROVED" ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-6">
          <div className="flex items-start gap-3 text-[var(--color-warning)]">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                KYC Verification Required
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Scheduling and managing auctions requires{" "}
                <strong>Approved KYC</strong>. Current KYC status:{" "}
                <strong>{user.kyc_status.replace(/_/g, " ")}</strong>.
              </p>
            </div>
          </div>
          <Link
            to="/kyc"
            className="inline-flex min-h-[36px] items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-xs font-medium text-[var(--color-text-inverse)]"
          >
            Complete KYC
          </Link>
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter auction status"
              className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="LIVE">Live</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="UNLISTED">Unlisted</option>
            </select>
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Create Auction
            </Button>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : auctions.length === 0 ? (
            <Card className="p-10 text-center">
              <Gavel className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No auctions created yet
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Once a product receives expert approval, schedule an auction here.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Lot</th>
                      <th className="px-4 py-3 font-semibold">Format</th>
                      <th className="px-4 py-3 font-semibold">Base / Highest</th>
                      <th className="px-4 py-3 font-semibold">Schedule</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {auctions.map((a) => (
                      <tr key={a.auction_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {a.product_title || a.title}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            Auction #{a.auction_id} • {a.participant_count} bidders
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {a.auction_type}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <p className="font-medium text-[var(--color-text)]">
                            Base: {formatCurrency(a.base_price)}
                          </p>
                          <p className="text-[11px] text-[var(--color-primary)]">
                            Top: {a.highest_bid ? formatCurrency(a.highest_bid) : "No bids"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-[var(--color-text-secondary)]">
                          <p>Start: {formatDateTime(a.start_time)}</p>
                          <p>End: {formatDateTime(a.end_time)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {a.status === "DRAFT" && (
                              <>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openEditModal(a)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </Button>
                                <Button
                                  variant="accent"
                                  size="sm"
                                  onClick={() => setPublishTarget(a)}
                                >
                                  <Rocket className="h-3.5 w-3.5" />
                                  Publish
                                </Button>
                              </>
                            )}
                            {(a.status === "DRAFT" || a.status === "UPCOMING") && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => setCancelTarget(a)}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Cancel
                              </Button>
                            )}
                            {(a.status === "COMPLETED" || a.status === "CANCELLED") && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openReauction(a)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Re-auction
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openParticipants(a)}
                            >
                              <Users className="h-3.5 w-3.5" />
                              Bidders
                            </Button>
                            <Link
                              to={`/auctions/${a.auction_id}`}
                              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                            >
                              Room <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Create / Edit Draft Auction Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditingAuction(null);
        }}
        title={editingAuction ? "Update Draft Auction" : "Schedule New Auction"}
        subtitle={
          editingAuction
            ? editingAuction.product_title || editingAuction.title
            : "Select an expert-approved product verification dossier."
        }
        size="lg"
      >
        <form onSubmit={handleSaveAuction} className="space-y-4">
          {editingAuction ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Verified Lot
              </label>
              <input
                type="text"
                disabled
                value={`${editingAuction.product_title || editingAuction.title} (Auction #${editingAuction.auction_id})`}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2 text-sm text-[var(--color-text-secondary)]"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Verified Lot *
              </label>
              <select
                required
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Select approved lot</option>
                {approvedLots.map((lot) => (
                  <option
                    key={lot.product.product_id}
                    value={String(lot.product.product_id)}
                  >
                    {lot.product.title} (Est:{" "}
                    {formatCurrency(lot.request.estimated_min_price)} –{" "}
                    {formatCurrency(lot.request.estimated_max_price)})
                  </option>
                ))}
              </select>
              {approvedLots.length === 0 && (
                <p className="mt-1 text-xs text-[var(--color-warning)]">
                  No verified products available yet. Approve a product under Seller Products first.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Format *
              </label>
              <select
                value={auctionType}
                onChange={(e) => setAuctionType(e.target.value as AuctionType)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                <option value="Open-bid">Open-bid</option>
                <option value="First-price sealed">First-price sealed</option>
                <option value="Second-price sealed">Second-price sealed</option>
                <option value="Buy Now">Buy Now</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Base Price (INR) *
              </label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Min Bid Increment
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                value={minIncrement}
                onChange={(e) => setMinIncrement(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Start Time *
              </label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                End Time *
              </label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Security Deposit (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={depositPct}
                onChange={(e) => setDepositPct(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Entry Fee (INR)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-xs">
            {auctionType === "Open-bid" && (
              <label className="flex items-center gap-2 font-medium text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={proxyEnabled}
                  onChange={(e) => setProxyEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                Allow Proxy Bidding
              </label>
            )}
            <label className="flex items-center gap-2 font-medium text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={antiSnipingEnabled}
                onChange={(e) => setAntiSnipingEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              Enable Anti-Sniping Extension
            </label>
            <label className="flex items-center gap-2 font-medium text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={buyNowEnabled || auctionType === "Buy Now"}
                disabled={auctionType === "Buy Now"}
                onChange={(e) => setBuyNowEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              Enable Buy Now
            </label>
          </div>

          {(buyNowEnabled || auctionType === "Buy Now") && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Buy Now Price (INR) *
              </label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={buyNowPrice}
                onChange={(e) => setBuyNowPrice(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCreateOpen(false);
                setEditingAuction(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              {editingAuction ? "Save Changes" : "Save Draft Auction"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(publishTarget)}
        onClose={() => setPublishTarget(null)}
        onConfirm={handleConfirmPublish}
        title="Publish auction to catalogue?"
        description={
          <span>
            Publishing <strong>{publishTarget?.product_title || publishTarget?.title}</strong>{" "}
            opens registration immediately and sends alerts to eligible buyers.
          </span>
        }
        confirmLabel="Publish Auction"
        variant="accent"
        loading={publishing}
      />

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Auction"
        subtitle={cancelTarget?.product_title || cancelTarget?.title}
      >
        <form onSubmit={handleCancelSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Cancellation Reason *
            </label>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Explain why this auction is being withdrawn..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCancelTarget(null)}
            >
              Back
            </Button>
            <Button type="submit" variant="danger" loading={cancelling}>
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reauctionTarget)}
        onClose={() => setReauctionTarget(null)}
        title="Schedule Re-auction"
        subtitle={reauctionTarget?.product_title || reauctionTarget?.title}
      >
        <form onSubmit={handleReauctionSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                New Start Time *
              </label>
              <input
                type="datetime-local"
                required
                value={reStartTime}
                onChange={(e) => setReStartTime(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                New End Time *
              </label>
              <input
                type="datetime-local"
                required
                value={reEndTime}
                onChange={(e) => setReEndTime(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Adjusted Base Price (INR)
            </label>
            <input
              type="number"
              min={1}
              step="0.01"
              value={reBasePrice}
              onChange={(e) => setReBasePrice(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setReauctionTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={reauctioning}>
              Create Re-auction
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(participantsTarget)}
        onClose={() => setParticipantsTarget(null)}
        title={`Registered Bidders — Auction #${participantsTarget?.auction_id || ""}`}
        size="lg"
      >
        {loadingParts ? (
          <Skeleton className="h-28 w-full" />
        ) : participants.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--color-text-secondary)]">
            No bidders registered yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase text-[var(--color-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Bidder</th>
                  <th className="px-3 py-2 font-semibold">Deposit</th>
                  <th className="px-3 py-2 font-semibold">Payment</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {participants.map((p) => (
                  <tr key={p.participant_id}>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">
                      {p.username || `User #${p.user_id}`}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {formatCurrency(p.deposit_amount)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={p.payment_status} />
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
