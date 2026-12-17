"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Ban, Eye, Search } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  AuctionDetail,
  adminUnlistAuction,
  getAdminAuctions,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminAuctionsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [auctions, setAuctions] = useState<AuctionDetail[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [unlisting, setUnlisting] = useState<AuctionDetail | null>(null);
  const [reason, setReason] = useState("");
  const [unlistBusy, setUnlistBusy] = useState(false);

  const loadAuctions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminAuctions({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setAuctions(res.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load auctions",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadAuctions();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadAuctions, user]);

  async function handleUnlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unlisting) return;
    setUnlistBusy(true);
    try {
      await adminUnlistAuction(unlisting.auction_id, reason.trim());
      toast({
        title: "Auction unlisted and participant deposits refunded",
        variant: "success",
      });
      setUnlisting(null);
      setReason("");
      await loadAuctions();
    } catch (err) {
      toast({
        title: "Unlist failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setUnlistBusy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Auctions Monitor"
      pageSubtitle="Monitor active and upcoming auctions across the marketplace and unlist suspicious lots."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lot or seller..."
                className={`${INPUT_CLASS} w-64 pl-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${INPUT_CLASS} w-48`}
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

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                    <th className="px-5 py-3">Lot</th>
                    <th className="px-5 py-3">Seller</th>
                    <th className="px-5 py-3">Base Price</th>
                    <th className="px-5 py-3">Schedule</th>
                    <th className="px-5 py-3">Activity</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {auctions.map((a) => (
                    <tr key={a.auction_id} className="hover:bg-[var(--color-bg)]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{a.title}</p>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          #{a.auction_id} · {a.auction_type}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                        @{a.seller_username}
                      </td>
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
                        <div className="inline-flex gap-1.5">
                          <Link
                            href={`/auctions/${a.auction_id}`}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Link>
                          {!["COMPLETED", "CANCELLED", "UNLISTED"].includes(a.status) && (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => setUnlisting(a)}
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
        </div>
      )}

      <Modal
        open={Boolean(unlisting)}
        onClose={() => setUnlisting(null)}
        title="Unlist Auction"
        subtitle="Unlisting cancels the auction immediately and refunds all participant deposits."
        size="sm"
      >
        <form onSubmit={handleUnlistSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Reason *</label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setUnlisting(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={unlistBusy}>
              Confirm Unlist
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
