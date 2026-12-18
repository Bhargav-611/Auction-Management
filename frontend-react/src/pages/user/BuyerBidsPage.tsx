import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, ExternalLink, Gavel, Save, Users } from "lucide-react";
import {
  ApiError,
  BidItem,
  ParticipantItem,
  getMyBids,
  getMyParticipations,
  updateProxyBidConfig,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/ToastProvider";

export default function BuyerBidsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"participations" | "bids">("participations");
  const [participations, setParticipations] = useState<ParticipantItem[]>([]);
  const [bids, setBids] = useState<BidItem[]>([]);
  const [bidPage, setBidPage] = useState(1);
  const [fetching, setFetching] = useState(true);

  const [editingPart, setEditingPart] = useState<ParticipantItem | null>(null);
  const [proxyEnabled, setProxyEnabled] = useState(false);
  const [maxProxyPrice, setMaxProxyPrice] = useState("");
  const [savingProxy, setSavingProxy] = useState(false);

  const loadData = useCallback(async () => {
    setFetching(true);
    try {
      const [partRes, bidsRes] = await Promise.all([
        getMyParticipations(),
        getMyBids(),
      ]);
      setParticipations(partRes.data || []);
      setBids(bidsRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load bidding activity",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadData]);

  function openProxyModal(item: ParticipantItem) {
    setEditingPart(item);
    setProxyEnabled(Boolean(item.proxy_bidding_enabled));
    setMaxProxyPrice(item.max_proxy_bid_price ? String(item.max_proxy_bid_price) : "");
  }

  async function handleSaveProxy(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPart) return;
    setSavingProxy(true);
    try {
      await updateProxyBidConfig(editingPart.participant_id, {
        proxy_bidding_enabled: proxyEnabled,
        max_proxy_bid_price:
          proxyEnabled && maxProxyPrice ? Number(maxProxyPrice) : null,
      });
      toast({ title: "Proxy bidding updated", variant: "success" });
      setEditingPart(null);
      await loadData();
    } catch (err) {
      toast({
        title: "Could not update proxy config",
        description: err instanceof ApiError ? err.message : "Check maximum bid ceiling.",
        variant: "error",
      });
    } finally {
      setSavingProxy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="My Bids & Participations"
      pageSubtitle="Registered lots, active proxy ceilings, and chronological bid ledger."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
            <div className="flex items-center gap-2">
              <Button
                variant={tab === "participations" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("participations")}
              >
                <Users className="h-3.5 w-3.5" />
                Participations ({participations.length})
              </Button>
              <Button
                variant={tab === "bids" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("bids")}
              >
                <Gavel className="h-3.5 w-3.5" />
                Bid History ({bids.length})
              </Button>
            </div>
            <Link
              to="/auctions"
              className="text-xs font-medium text-[var(--color-primary)] hover:underline"
            >
              Browse Live Auctions
            </Link>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : tab === "participations" ? (
            participations.length === 0 ? (
              <Card className="p-10 text-center">
                <Users className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
                <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                  No auction participations yet
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  Register for an upcoming or live auction to start bidding.
                </p>
                <div className="mt-4">
                  <Link
                    to="/auctions"
                    className="inline-flex rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-2 text-xs font-medium text-[var(--color-text-inverse)]"
                  >
                    Explore Catalogue
                  </Link>
                </div>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Lot</th>
                        <th className="px-4 py-3 font-semibold">Auction Status</th>
                        <th className="px-4 py-3 font-semibold">Your Status</th>
                        <th className="px-4 py-3 font-semibold">Deposit / Entry</th>
                        <th className="px-4 py-3 font-semibold">Proxy Bid</th>
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {participations.map((p) => (
                        <tr key={p.participant_id} className="hover:bg-[var(--color-background)]">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[var(--color-text)]">
                              {p.product_title || `Auction #${p.auction_id}`}
                            </p>
                            <p className="text-[11px] text-[var(--color-text-secondary)]">
                              {p.category_name || "Catalogue"} • {p.auction_type || "Auction"}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={p.auction_status || "UPCOMING"} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={p.status} />
                          </td>
                          <td className="px-4 py-3 tabular-nums">
                            <p className="font-medium text-[var(--color-text)]">
                              {formatCurrency(p.deposit_amount)}
                            </p>
                            <p className="text-[11px] text-[var(--color-text-secondary)]">
                              Fee: {formatCurrency(p.entry_fee_amount)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            {p.proxy_bidding_enabled ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] tabular-nums">
                                <Bot className="h-3.5 w-3.5" />
                                Max {formatCurrency(p.max_proxy_bid_price)}
                              </span>
                            ) : (
                              <span className="text-[var(--color-text-muted)]">Off</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {p.auction_proxy_enabled &&
                                (p.auction_status === "UPCOMING" ||
                                  p.auction_status === "LIVE") && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openProxyModal(p)}
                                  >
                                    Configure Proxy
                                  </Button>
                                )}
                              <Link
                                to={`/auctions/${p.auction_id}`}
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
            )
          ) : bids.length === 0 ? (
            <Card className="p-10 text-center">
              <Gavel className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No bids placed yet
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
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
                      <table className="w-full min-w-[680px] text-left text-xs">
                        <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Lot</th>
                            <th className="px-4 py-3 font-semibold">Bid Type</th>
                            <th className="px-4 py-3 font-semibold">Amount</th>
                            <th className="px-4 py-3 font-semibold">Auction Status</th>
                            <th className="px-4 py-3 font-semibold">Placed At</th>
                            <th className="px-4 py-3 text-right font-semibold">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)]">
                          {pageBids.map((b) => (
                            <tr key={b.bid_id} className="hover:bg-[var(--color-background)]">
                              <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                                {b.product_title || `Auction #${b.auction_id}`}
                              </td>
                              <td className="px-4 py-3">
                                <StatusBadge status={b.bid_type} />
                              </td>
                              <td className="px-4 py-3 font-semibold text-[var(--color-primary)] tabular-nums">
                                {formatCurrency(b.bid_amount)}
                              </td>
                              <td className="px-4 py-3">
                                <StatusBadge status={b.auction_status || "LIVE"} />
                              </td>
                              <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                                {formatDateTime(b.bid_time)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <Link
                                  to={`/auctions/${b.auction_id}`}
                                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                                >
                                  View Lot <ExternalLink className="h-3 w-3" />
                                </Link>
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
            </Card>
          )}
        </div>
      )}

      <Modal
        open={Boolean(editingPart)}
        onClose={() => setEditingPart(null)}
        title="Configure Proxy Bidding"
        subtitle={editingPart?.product_title || `Auction #${editingPart?.auction_id || ""}`}
      >
        <form onSubmit={handleSaveProxy} className="space-y-4">
          <label className="flex items-center gap-2.5 text-sm font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={proxyEnabled}
              onChange={(e) => setProxyEnabled(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            Enable automated proxy bidding up to ceiling
          </label>

          {proxyEnabled && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Maximum Proxy Bid Ceiling (INR)
              </label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={maxProxyPrice}
                onChange={(e) => setMaxProxyPrice(e.target.value)}
                placeholder="e.g. 50000"
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingPart(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingProxy}>
              <Save className="h-4 w-4" />
              Save Proxy Config
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
