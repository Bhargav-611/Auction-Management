import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, ShoppingBag, Store } from "lucide-react";
import { ApiError, OrderItem, getMyOrders } from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function OrdersPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"purchase" | "sale">("purchase");
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const loadOrders = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getMyOrders(tab);
      setOrders(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load orders",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadOrders();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadOrders]);

  return (
    <DashboardShell
      user={user}
      pageTitle="Orders & Fulfilment"
      pageSubtitle="Track auction wins, buyer payments, courier dispatch and delivery confirmation."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
            <Button
              variant={tab === "purchase" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("purchase")}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Purchase Orders
            </Button>
            <Button
              variant={tab === "sale" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("sale")}
            >
              <Store className="h-3.5 w-3.5" />
              Sale Orders
            </Button>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <Card className="p-10 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No {tab === "purchase" ? "purchase" : "sale"} orders yet
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Orders are created automatically when an auction closes with a winning buyer.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Order</th>
                      <th className="px-4 py-3 font-semibold">Lot Title</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Payment</th>
                      <th className="px-4 py-3 font-semibold">Fulfilment</th>
                      <th className="px-4 py-3 font-semibold">Settlement</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {orders.map((o) => (
                      <tr key={o.order_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[var(--color-text)]">
                            #{o.order_id}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            {formatDateTime(o.created_at)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {o.product_title}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {tab === "purchase"
                              ? `Seller: ${o.seller_username || `#${o.seller_id}`}`
                              : `Buyer: ${o.buyer_username || `#${o.buyer_id}`}`}
                          </p>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <p className="font-semibold text-[var(--color-primary)]">
                            {formatCurrency(o.order_amount)}
                          </p>
                          {tab === "sale" && (
                            <p className="text-[11px] text-[var(--color-text-secondary)]">
                              Net: {formatCurrency(o.net_seller_payout)}
                            </p>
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
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/orders/${o.order_id}`}
                            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                          >
                            Manage <ExternalLink className="h-3 w-3" />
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
