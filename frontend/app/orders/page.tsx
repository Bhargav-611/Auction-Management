"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ShoppingBag } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { OrderItem, getMyOrders } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

function OrdersListContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "sale" ? "sale" : "purchase";

  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"purchase" | "sale">(initialTab);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyOrders(tab);
      setOrders(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load orders",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadOrders();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadOrders, user]);

  return (
    <DashboardShell
      user={user}
      pageTitle="Orders & Settlements"
      pageSubtitle="Complete winner balances, dispatch sold items, track deliveries, and view immediate settlements."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            <button
              type="button"
              onClick={() => setTab("purchase")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "purchase"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Purchases (Buyer)
            </button>
            <button
              type="button"
              onClick={() => setTab("sale")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "sale"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Sales &amp; Payouts (Seller)
            </button>
          </div>

          {orders.length === 0 ? (
            <Card className="p-8 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                No {tab} orders yet.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Order</th>
                      <th className="px-5 py-3">Lot</th>
                      <th className="px-5 py-3">Order Total</th>
                      <th className="px-5 py-3">Payment</th>
                      <th className="px-5 py-3">Fulfillment</th>
                      <th className="px-5 py-3">Settlement</th>
                      <th className="px-5 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {orders.map((o) => (
                      <tr key={o.order_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5 font-mono text-xs">
                          #{o.order_id}
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {formatDateTime(o.created_at)}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-[var(--color-text)]">
                          {o.product_title}
                        </td>
                        <td className="px-5 py-3.5 font-semibold tabular-nums text-[var(--color-primary)]">
                          {formatCurrency(o.order_amount)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={o.winner_payment_status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={o.order_status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={o.settlement_status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            href={`/orders/${o.order_id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:text-[var(--color-accent)]"
                          >
                            Manage
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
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
    </DashboardShell>
  );
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <DashboardSkeleton />
        </div>
      }
    >
      <OrdersListContent />
    </Suspense>
  );
}
