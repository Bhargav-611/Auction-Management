"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, CreditCard, Gavel } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  BidItem,
  ParticipantItem,
  getMyBids,
  getMyParticipations,
  initiatePayment,
  updateProxyBidConfig,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function BuyerBidsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"participations" | "bids">("participations");
  const [participations, setParticipations] = useState<ParticipantItem[]>([]);
  const [bids, setBids] = useState<BidItem[]>([]);
  const [bidPage, setBidPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [editingProxy, setEditingProxy] = useState<ParticipantItem | null>(null);
  const [proxyEnabled, setProxyEnabled] = useState(false);
  const [maxProxy, setMaxProxy] = useState("");
  const [savingProxy, setSavingProxy] = useState(false);
  const [payingId, setPayingId] = useState<string | number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [partRes, bidRes] = await Promise.all([
        getMyParticipations(),
        getMyBids(),
      ]);
      setParticipations(partRes.data || []);
      setBids(bidRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load buyer activity",
        description: err instanceof Error ? err.message : "Error fetching data.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData, user]);

  async function handleCompletePayment(p: ParticipantItem) {
    if (!p.auction_id) return;
    setPayingId(p.participant_id);
    try {
      if (Number(p.deposit_amount || 0) > 0) {
        await initiatePayment({
          transaction_type: "SECURITY_DEPOSIT",
          auction_id: Number(p.auction_id),
          confirm_payment: true,
        });
      }
      if (Number(p.entry_fee_amount || 0) > 0) {
        await initiatePayment({
          transaction_type: "ENTRY_FEE",
          auction_id: Number(p.auction_id),
          confirm_payment: true,
        });
      }
      toast({ title: "Participation confirmed", variant: "success" });
      await loadData();
    } catch (err) {
      toast({
        title: "Payment failed",
        description: err instanceof ApiError ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setPayingId(null);
    }
  }

  async function handleSaveProxy(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProxy) return;
    setSavingProxy(true);
    try {
      await updateProxyBidConfig(editingProxy.participant_id, {
        proxy_bidding_enabled: proxyEnabled,
        max_proxy_bid_price: proxyEnabled ? Number(maxProxy) : null,
      });
      toast({ title: "Proxy configuration updated", variant: "success" });
      setEditingProxy(null);
      await loadData();
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "Unable to update proxy settings.",
        variant: "error",
      });
    } finally {
      setSavingProxy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Buyer Participations & Bids"
      pageSubtitle="Track registered auctions, automated proxy ceilings, and placed bids."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            <button
              type="button"
              onClick={() => setTab("participations")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "participations"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Participations ({participations.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("bids")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "bids"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Placed Bids ({bids.length})
            </button>
          </div>

          {tab === "participations" ? (
            participations.length === 0 ? (
              <Card className="p-8 text-center">
                <Gavel className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
                <p className="mt-2 text-sm font-medium text-[var(--color-text)]">
                  You have not joined any auctions yet.
                </p>
                <Link
                  href="/auctions"
                  className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-xs font-medium text-[var(--color-text-inverse)]"
                >
                  Browse Auctions
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                        <th className="px-5 py-3">Lot</th>
                        <th className="px-5 py-3">Auction Status</th>
                        <th className="px-5 py-3">Participation</th>
                        <th className="px-5 py-3">Deposit / Fee</th>
                        <th className="px-5 py-3">Proxy Bidding</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {participations.map((p) => (
                        <tr key={p.participant_id} className="hover:bg-[var(--color-bg)]">
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/auctions/${p.auction_id}`}
                              className="font-medium text-[var(--color-primary)] hover:underline"
                            >
                              {p.product_title || `Auction #${p.auction_id}`}
                            </Link>
                            <p className="text-xs text-[var(--color-text-secondary)]">
                              {p.category_name} · {p.auction_type}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            {p.auction_status && <StatusBadge status={p.auction_status} />}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col gap-1">
                              <StatusBadge status={p.status} />
                              <span className="text-[11px] text-[var(--color-text-secondary)]">
                                Pay: {p.payment_status}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-xs tabular-nums text-[var(--color-text-secondary)]">
                            Dep: {formatCurrency(p.deposit_amount)}
                            <br />
                            Fee: {formatCurrency(p.entry_fee_amount)}
                          </td>
                          <td className="px-5 py-3.5 text-xs tabular-nums">
                            {p.proxy_bidding_enabled ? (
                              <span className="font-medium text-[var(--color-success)]">
                                Max {formatCurrency(p.max_proxy_bid_price)}
                              </span>
                            ) : (
                              <span className="text-[var(--color-text-secondary)]">Disabled</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-2">
                              {p.status === "PENDING" && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  loading={payingId === p.participant_id}
                                  onClick={() => handleCompletePayment(p)}
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                  Pay Now
                                </Button>
                              )}
                              {p.status === "ACTIVE" &&
                                p.auction_type === "Open-bid" &&
                                (p.auction_status === "UPCOMING" ||
                                  p.auction_status === "LIVE") && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setEditingProxy(p);
                                      setProxyEnabled(Boolean(p.proxy_bidding_enabled));
                                      setMaxProxy(
                                        p.max_proxy_bid_price
                                          ? String(p.max_proxy_bid_price)
                                          : ""
                                      );
                                    }}
                                  >
                                    <Bot className="h-3.5 w-3.5" />
                                    Proxy
                                  </Button>
                                )}
                              <Link
                                href={`/auctions/${p.auction_id}`}
                                className="inline-flex min-h-[34px] items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                              >
                                Room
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
            <Card className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
              No bids placed yet.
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
                      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                            <th className="px-5 py-3">Lot</th>
                            <th className="px-5 py-3">Bid Type</th>
                            <th className="px-5 py-3">Amount</th>
                            <th className="px-5 py-3">Auction Status</th>
                            <th className="px-5 py-3 text-right">Placed At</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)]">
                          {pageBids.map((b) => (
                            <tr key={b.bid_id} className="hover:bg-[var(--color-bg)]">
                              <td className="px-5 py-3.5 font-medium">
                                <Link
                                  href={`/auctions/${b.auction_id}`}
                                  className="text-[var(--color-primary)] hover:underline"
                                >
                                  {b.product_title || `Auction #${b.auction_id}`}
                                </Link>
                              </td>
                              <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                                {b.bid_type}
                              </td>
                              <td className="px-5 py-3.5 font-semibold tabular-nums text-[var(--color-primary)]">
                                {formatCurrency(b.bid_amount)}
                              </td>
                              <td className="px-5 py-3.5">
                                {b.auction_status && <StatusBadge status={b.auction_status} />}
                              </td>
                              <td className="px-5 py-3.5 text-right text-xs text-[var(--color-text-secondary)]">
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
            </Card>
          )}
        </div>
      )}

      <Modal
        open={Boolean(editingProxy)}
        onClose={() => setEditingProxy(null)}
        title="Configure Proxy Bidding"
        subtitle={editingProxy?.product_title}
        size="sm"
      >
        <form onSubmit={handleSaveProxy} className="space-y-4">
          <label className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={proxyEnabled}
              onChange={(e) => setProxyEnabled(e.target.checked)}
            />
            Enable automated proxy bidding
          </label>
          {proxyEnabled && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Maximum Proxy Bid Amount *
              </label>
              <input
                type="number"
                required
                min={editingProxy?.base_price || "1"}
                step="0.01"
                value={maxProxy}
                onChange={(e) => setMaxProxy(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          )}
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setEditingProxy(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingProxy}>
              Save Settings
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
