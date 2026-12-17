"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { OrderItem, getAdminOrders } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminOrdersPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [orderStatus, setOrderStatus] = useState("");
  const [settlementStatus, setSettlementStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminOrders({
        order_status: orderStatus || undefined,
        settlement_status: settlementStatus || undefined,
        limit: 50,
      });
      setOrders(res.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load orders",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [orderStatus, settlementStatus, toast]);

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
      pageTitle="Orders & Shipments Monitor"
      pageSubtitle="Track order payments, courier dispatch, delivery confirmation, and seller payouts."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-3">
            <select
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value)}
              className={`${INPUT_CLASS} w-52`}
            >
              <option value="">All Order Statuses</option>
              <option value="PENDING_DISPATCH">Pending Dispatch</option>
              <option value="DISPATCHED">Dispatched</option>
              <option value="DELIVERED">Delivered</option>
            </select>
            <select
              value={settlementStatus}
              onChange={(e) => setSettlementStatus(e.target.value)}
              className={`${INPUT_CLASS} w-52`}
            >
              <option value="">All Settlement Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="SETTLED">Settled</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Lot</th>
                    <th className="px-5 py-3">Buyer / Seller</th>
                    <th className="px-5 py-3">Amount / Commission</th>
                    <th className="px-5 py-3">Order Status</th>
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
                      <td className="px-5 py-3.5 font-medium">{o.product_title}</td>
                      <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                        B: @{o.buyer_username}
                        <br />
                        S: @{o.seller_username}
                      </td>
                      <td className="px-5 py-3.5 text-xs tabular-nums">
                        <strong>{formatCurrency(o.order_amount)}</strong>
                        <p className="text-[var(--color-text-secondary)]">
                          Fee: {formatCurrency(o.commission_amount)}
                        </p>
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
                          Inspect
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
