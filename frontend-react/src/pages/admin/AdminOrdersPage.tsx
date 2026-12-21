import { useCallback, useEffect, useState } from "react";
import { ShoppingBag, Truck } from "lucide-react";
import {
  ApiError,
  OrderItem,
  getAdminOrders,
  getAdminShipments,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminOrdersPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"orders" | "shipments">("orders");
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [shipments, setShipments] = useState<OrderItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const [orderStatus, setOrderStatus] = useState("");
  const [settlementStatus, setSettlementStatus] = useState("");

  const loadData = useCallback(async () => {
    setFetching(true);
    try {
      const [ordRes, shipRes] = await Promise.all([
        getAdminOrders({
          order_status: orderStatus || undefined,
          settlement_status: settlementStatus || undefined,
          limit: 50,
        }),
        getAdminShipments({
          order_status: orderStatus || undefined,
          limit: 50,
        }),
      ]);
      setOrders(ordRes.data?.items || []);
      setShipments(shipRes.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load orders",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [orderStatus, settlementStatus, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadData]);

  const rows = tab === "orders" ? orders : shipments;

  return (
    <DashboardShell
      user={user}
      pageTitle="Orders & Logistics"
      pageSubtitle="Monitor buyer settlement completion, courier dispatch, and delivery timelines."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant={tab === "orders" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("orders")}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                All Orders ({orders.length})
              </Button>
              <Button
                variant={tab === "shipments" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("shipments")}
              >
                <Truck className="h-3.5 w-3.5" />
                Shipments ({shipments.length})
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value)}
                aria-label="Filter order status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              >
                <option value="">All Fulfilment</option>
                <option value="PENDING_DISPATCH">Pending Dispatch</option>
                <option value="DISPATCHED">Dispatched</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              {tab === "orders" && (
                <select
                  value={settlementStatus}
                  onChange={(e) => setSettlementStatus(e.target.value)}
                  aria-label="Filter settlement status"
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
                >
                  <option value="">All Settlements</option>
                  <option value="PENDING">Pending</option>
                  <option value="SETTLED">Settled</option>
                  <option value="REFUNDED_TO_BUYER">Refunded to Buyer</option>
                </select>
              )}
            </div>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : rows.length === 0 ? (
            <Card className="p-10 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No orders matched
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Order</th>
                      <th className="px-4 py-3 font-semibold">Lot & Parties</th>
                      <th className="px-4 py-3 font-semibold">Financials</th>
                      <th className="px-4 py-3 font-semibold">Courier / Tracking</th>
                      <th className="px-4 py-3 font-semibold">Payment</th>
                      <th className="px-4 py-3 font-semibold">Fulfilment</th>
                      <th className="px-4 py-3 font-semibold">Settlement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {rows.map((o) => (
                      <tr key={o.order_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3 font-mono font-semibold text-[var(--color-text)]">
                          #{o.order_id}
                          <span className="block font-sans text-[11px] font-normal text-[var(--color-text-muted)]">
                            {formatDateTime(o.created_at)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {o.product_title}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            Buyer: @{o.buyer_username} → Seller: @{o.seller_username}
                          </p>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <p className="font-semibold text-[var(--color-primary)]">
                            {formatCurrency(o.order_amount)}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            Fee: {formatCurrency(o.commission_amount)} • Net:{" "}
                            {formatCurrency(o.net_seller_payout)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {o.courier_name ? (
                            <div>
                              <p className="font-medium text-[var(--color-text)]">
                                {o.courier_name}
                              </p>
                              <p className="font-mono text-[11px]">
                                {o.tracking_number}
                              </p>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.winner_payment_status} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.order_status} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.settlement_status} />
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
