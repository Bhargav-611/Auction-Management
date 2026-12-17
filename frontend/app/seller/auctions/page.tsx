"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban,
  Eye,
  Gavel,
  RefreshCw,
  Rocket,
  Users,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  AuctionDetail,
  ParticipantItem,
  cancelAuction,
  getAuctionParticipants,
  getMyAuctions,
  publishAuction,
  reauctionAuction,
} from "@/lib/api";
import { formatCurrency, formatDateTime, toDatetimeLocalInput } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function SellerAuctionsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [auctions, setAuctions] = useState<Array<AuctionDetail & { product_title?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const [publishing, setPublishing] = useState<AuctionDetail | null>(null);
  const [publishingBusy, setPublishingBusy] = useState(false);

  const [cancelling, setCancelling] = useState<AuctionDetail | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingBusy, setCancellingBusy] = useState(false);

  const [reauctioning, setReauctioning] = useState<AuctionDetail | null>(null);
  const [reStart, setReStart] = useState("");
  const [reEnd, setReEnd] = useState("");
  const [reBase, setReBase] = useState("");
  const [reBusy, setReBusy] = useState(false);

  const [participantsModal, setParticipantsModal] = useState<{
    title: string;
    rows: ParticipantItem[];
  } | null>(null);

  const loadAuctions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyAuctions(statusFilter || undefined);
      setAuctions(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load auctions",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadAuctions();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadAuctions, user]);

  async function handlePublishConfirm() {
    if (!publishing) return;
    setPublishingBusy(true);
    try {
      const res = await publishAuction(publishing.auction_id);
      toast({ title: res.message || "Auction published", variant: "success" });
      setPublishing(null);
      await loadAuctions();
    } catch (err) {
      toast({
        title: "Publish failed",
        description: err instanceof ApiError ? err.message : "Cannot publish.",
        variant: "error",
      });
    } finally {
      setPublishingBusy(false);
    }
  }

  async function handleCancelSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelling) return;
    setCancellingBusy(true);
    try {
      await cancelAuction(cancelling.auction_id, cancelReason.trim());
      toast({
        title: "Auction cancelled and deposits refunded",
        variant: "info",
      });
      setCancelling(null);
      setCancelReason("");
      await loadAuctions();
    } catch (err) {
      toast({
        title: "Cancel failed",
        description: err instanceof ApiError ? err.message : "Cannot cancel.",
        variant: "error",
      });
    } finally {
      setCancellingBusy(false);
    }
  }

  async function handleReauctionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reauctioning) return;
    setReBusy(true);
    try {
      await reauctionAuction(reauctioning.auction_id, {
        start_time: new Date(reStart).toISOString(),
        end_time: new Date(reEnd).toISOString(),
        base_price: reBase ? Number(reBase) : undefined,
      });
      toast({ title: "Reauction draft created", variant: "success" });
      setReauctioning(null);
      await loadAuctions();
    } catch (err) {
      toast({
        title: "Reauction failed",
        description: err instanceof ApiError ? err.message : "Cooldown or validation error.",
        variant: "error",
      });
    } finally {
      setReBusy(false);
    }
  }

  async function handleViewParticipants(a: AuctionDetail & { product_title?: string }) {
    try {
      const res = await getAuctionParticipants(a.auction_id);
      setParticipantsModal({
        title: a.product_title || a.title || `Auction #${a.auction_id}`,
        rows: res.data || [],
      });
    } catch (err) {
      toast({
        title: "Failed to load participants",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Seller Auctions"
      pageSubtitle="Publish drafted lots, monitor participants, cancel upcoming sales, or reauction unsold lots."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${INPUT_CLASS} w-52`}
            >
              <option value="">All Auction Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="LIVE">Live</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="UNLISTED">Unlisted</option>
            </select>

            <Link
              href="/seller/products"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-xs font-medium text-[var(--color-text-inverse)]"
            >
              Configure From Approved Product
            </Link>
          </div>

          {auctions.length === 0 ? (
            <Card className="p-8 text-center">
              <Gavel className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                No auctions created yet. Approve a product with an expert first, then create an auction draft.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Lot</th>
                      <th className="px-5 py-3">Format</th>
                      <th className="px-5 py-3">Base Price</th>
                      <th className="px-5 py-3">Window</th>
                      <th className="px-5 py-3">Activity</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {auctions.map((a) => (
                      <tr key={a.auction_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-[var(--color-text)]">
                            {a.product_title || a.title}
                          </p>
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            Auction #{a.auction_id}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs">{a.auction_type}</td>
                        <td className="px-5 py-3.5 font-medium tabular-nums">
                          {formatCurrency(a.base_price)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {formatDateTime(a.start_time)}
                          <br />
                          to {formatDateTime(a.end_time)}
                        </td>
                        <td className="px-5 py-3.5 text-xs tabular-nums">
                          {a.participant_count} joined · {a.bid_count} bids
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <Link
                              href={`/auctions/${a.auction_id}`}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Room
                            </Link>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => handleViewParticipants(a)}
                            >
                              <Users className="h-3.5 w-3.5" />
                            </Button>
                            {a.status === "DRAFT" && (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => setPublishing(a)}
                              >
                                <Rocket className="h-3.5 w-3.5" />
                                Publish
                              </Button>
                            )}
                            {(a.status === "DRAFT" || a.status === "UPCOMING") && (
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                onClick={() => setCancelling(a)}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Cancel
                              </Button>
                            )}
                            {(a.status === "CANCELLED" || a.status === "COMPLETED") && (
                              <Button
                                type="button"
                                variant="accent"
                                size="sm"
                                onClick={() => {
                                  setReauctioning(a);
                                  setReStart(toDatetimeLocalInput(new Date(Date.now() + 25 * 3600 * 1000)));
                                  setReEnd(toDatetimeLocalInput(new Date(Date.now() + 49 * 3600 * 1000)));
                                  setReBase(String(a.base_price));
                                }}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Reauction
                              </Button>
                            )}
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

      <ConfirmDialog
        open={Boolean(publishing)}
        onClose={() => setPublishing(null)}
        onConfirm={handlePublishConfirm}
        loading={publishingBusy}
        title="Publish Auction"
        description={`Publishing "${publishing?.product_title || publishing?.title}" makes it live or upcoming on the public marketplace immediately.`}
        confirmLabel="Publish Now"
      />

      <Modal
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title="Cancel Auction"
        subtitle="Cancelling an upcoming auction refunds all participant deposits and enforces the 24-hour reauction cooldown."
        size="sm"
      >
        <form onSubmit={handleCancelSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
              Cancellation Reason *
            </label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setCancelling(null)}>
              Back
            </Button>
            <Button type="submit" variant="danger" loading={cancellingBusy}>
              Confirm Cancel &amp; Refund
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reauctioning)}
        onClose={() => setReauctioning(null)}
        title="Create Reauction Draft"
        subtitle={reauctioning?.product_title || reauctioning?.title}
        size="sm"
      >
        <form onSubmit={handleReauctionSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
              New Start Time *
            </label>
            <input
              type="datetime-local"
              required
              value={reStart}
              onChange={(e) => setReStart(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
              New End Time *
            </label>
            <input
              type="datetime-local"
              required
              value={reEnd}
              onChange={(e) => setReEnd(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
              Base Price (Optional)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={reBase}
              onChange={(e) => setReBase(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setReauctioning(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={reBusy}>
              Create Reauction Draft
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(participantsModal)}
        onClose={() => setParticipantsModal(null)}
        title="Registered Participants"
        subtitle={participantsModal?.title}
        size="md"
      >
        {participantsModal && participantsModal.rows.length === 0 ? (
          <p className="text-sm text-[var(--color-text-secondary)]">
            No participants have joined yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] uppercase">
                  <th className="py-2 pr-4">Bidder</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Payment</th>
                  <th className="py-2">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {participantsModal?.rows.map((p) => (
                  <tr key={p.participant_id}>
                    <td className="py-2 pr-4 font-medium">@{p.username}</td>
                    <td className="py-2 pr-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-2 pr-4">{p.payment_status}</td>
                    <td className="py-2 text-[var(--color-text-secondary)]">
                      {formatDateTime(p.joined_at || p.created_at)}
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
