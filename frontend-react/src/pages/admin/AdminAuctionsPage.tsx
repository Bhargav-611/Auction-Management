import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, ExternalLink, Gavel } from "lucide-react";
import {
  ApiError,
  AuctionDetail,
  adminUnlistAuction,
  getAdminAuctions,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminAuctionsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [auctions, setAuctions] = useState<AuctionDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [fetching, setFetching] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [unlistTarget, setUnlistTarget] = useState<AuctionDetail | null>(null);
  const [reason, setReason] = useState("");
  const [unlisting, setUnlisting] = useState(false);

  const loadAuctions = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getAdminAuctions({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setAuctions(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch (err) {
      toast({
        title: "Failed to load auctions",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [statusFilter, search, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadAuctions();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadAuctions]);

  async function handleUnlist(e: React.FormEvent) {
    e.preventDefault();
    if (!unlistTarget) return;
    setUnlisting(true);
    try {
      await adminUnlistAuction(unlistTarget.auction_id, reason.trim());
      toast({
        title: "Auction unlisted",
        description: "Participant deposits queued for refund.",
        variant: "success",
      });
      setUnlistTarget(null);
      setReason("");
      await loadAuctions();
    } catch (err) {
      toast({
        title: "Could not unlist auction",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setUnlisting(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Auction Monitoring"
      pageSubtitle="Inspect live rooms, bidder activity, and enforce marketplace unlisting."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or seller..."
                className="w-60 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter auction status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="UPCOMING">Upcoming</option>
                <option value="LIVE">Live</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="UNLISTED">Unlisted</option>
              </select>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {total} auction(s)
            </p>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : auctions.length === 0 ? (
            <Card className="p-10 text-center">
              <Gavel className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No auctions matched
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Lot</th>
                      <th className="px-4 py-3 font-semibold">Seller</th>
                      <th className="px-4 py-3 font-semibold">Format</th>
                      <th className="px-4 py-3 font-semibold">Pricing</th>
                      <th className="px-4 py-3 font-semibold">Window</th>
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
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            #{a.auction_id} • {a.participant_count} bidders • {a.bid_count} bids
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          @{a.seller_username}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {a.auction_type}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <p className="font-medium text-[var(--color-text)]">
                            Base: {formatCurrency(a.base_price)}
                          </p>
                          <p className="text-[11px] text-[var(--color-primary)]">
                            Top: {a.highest_bid ? formatCurrency(a.highest_bid) : "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-[var(--color-text-secondary)]">
                          <p>{formatDateTime(a.start_time)}</p>
                          <p>{formatDateTime(a.end_time)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/auctions/${a.auction_id}`}
                              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                            >
                              Room <ExternalLink className="h-3 w-3" />
                            </Link>
                            {(a.status === "DRAFT" ||
                              a.status === "UPCOMING" ||
                              a.status === "LIVE") && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                  setUnlistTarget(a);
                                  setReason("");
                                }}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Unlist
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

      <Modal
        open={Boolean(unlistTarget)}
        onClose={() => setUnlistTarget(null)}
        title="Unlist Auction"
        subtitle={unlistTarget?.product_title || unlistTarget?.title}
      >
        <form onSubmit={handleUnlist} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Enforcement Reason *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this auction is being suspended/unlisted..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUnlistTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={unlisting}>
              Confirm Unlist
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
