import { useCallback, useEffect, useState } from "react";
import { CreditCard, Landmark, RotateCcw } from "lucide-react";
import {
  ApiError,
  TransactionItem,
  getAdminPayments,
  getAdminRefunds,
  getAdminSettlements,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminFinancePage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"payments" | "refunds" | "settlements">("payments");
  const [statusFilter, setStatusFilter] = useState("");
  const [payments, setPayments] = useState<TransactionItem[]>([]);
  const [refunds, setRefunds] = useState<TransactionItem[]>([]);
  const [settlements, setSettlements] = useState<TransactionItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const loadFinance = useCallback(async () => {
    setFetching(true);
    try {
      const [payRes, refRes, setRes] = await Promise.all([
        getAdminPayments({ status: statusFilter || undefined, limit: 50 }),
        getAdminRefunds({ status: statusFilter || undefined, limit: 50 }),
        getAdminSettlements({ status: statusFilter || undefined, limit: 50 }),
      ]);
      setPayments(payRes.data?.items || []);
      setRefunds(refRes.data?.items || []);
      setSettlements(setRes.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load financial ledger",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadFinance();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadFinance]);

  const rows =
    tab === "payments" ? payments : tab === "refunds" ? refunds : settlements;

  return (
    <DashboardShell
      user={user}
      pageTitle="Financial Ledger"
      pageSubtitle="Platform-wide deposits, final order payments, refunds and seller payouts."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={tab === "payments" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("payments")}
              >
                <CreditCard className="h-3.5 w-3.5" />
                Payments ({payments.length})
              </Button>
              <Button
                variant={tab === "refunds" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("refunds")}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Refunds ({refunds.length})
              </Button>
              <Button
                variant={tab === "settlements" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("settlements")}
              >
                <Landmark className="h-3.5 w-3.5" />
                Settlements ({settlements.length})
              </Button>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter transaction status"
              className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
            >
              <option value="">All Statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : rows.length === 0 ? (
            <Card className="p-10 text-center">
              <CreditCard className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No {tab} entries recorded
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Transaction</th>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {rows.map((tx) => (
                      <tr key={tx.transaction_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[var(--color-text)]">
                            #{tx.transaction_id}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {tx.transaction_type.replace(/_/g, " ")}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--color-text)]">
                            @{tx.username || tx.user_id}
                          </p>
                          {tx.email && (
                            <p className="text-[11px] text-[var(--color-text-secondary)]">
                              {tx.email}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {tx.product_title ||
                            (tx.order_id
                              ? `Order #${tx.order_id}`
                              : tx.auction_id
                              ? `Auction #${tx.auction_id}`
                              : "Platform")}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {tx.payment_method}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--color-primary)] tabular-nums">
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={tx.status} />
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {formatDateTime(tx.completed_at || tx.created_at)}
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
