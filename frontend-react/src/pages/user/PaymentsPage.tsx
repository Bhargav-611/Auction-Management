import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CreditCard, FileText, Landmark, RotateCcw } from "lucide-react";
import {
  ApiError,
  TransactionItem,
  getMyPayments,
  getMyRefunds,
  getMySettlements,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function PaymentsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"payments" | "refunds" | "settlements">("payments");
  const [payments, setPayments] = useState<TransactionItem[]>([]);
  const [refunds, setRefunds] = useState<TransactionItem[]>([]);
  const [settlements, setSettlements] = useState<TransactionItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const loadFinance = useCallback(async () => {
    setFetching(true);
    try {
      const [payRes, refRes, setRes] = await Promise.all([
        getMyPayments(),
        getMyRefunds(),
        getMySettlements(),
      ]);
      setPayments(payRes.data || []);
      setRefunds(refRes.data || []);
      setSettlements(setRes.data || []);
    } catch (err) {
      toast({
        title: "Could not load financial records",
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
      void loadFinance();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadFinance]);

  const activeRows =
    tab === "payments" ? payments : tab === "refunds" ? refunds : settlements;

  return (
    <DashboardShell
      user={user}
      pageTitle="Payments & Finance"
      pageSubtitle="Deposits, final payments, security deposit refunds, seller settlements and invoices."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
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
              Seller Settlements ({settlements.length})
            </Button>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : activeRows.length === 0 ? (
            <Card className="p-10 text-center">
              <CreditCard className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No {tab} recorded yet
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Transaction</th>
                      <th className="px-4 py-3 font-semibold">Lot / Order</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 text-right font-semibold">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {activeRows.map((tx) => (
                      <tr key={tx.transaction_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[var(--color-text)]">
                            #{tx.transaction_id}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {tx.transaction_type.replace(/_/g, " ")}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text)]">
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
                        <td className="px-4 py-3 text-right">
                          {tx.status === "SUCCESS" ? (
                            <Link
                              to={`/payments/${tx.transaction_id}/invoice`}
                              className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)]"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Invoice
                            </Link>
                          ) : (
                            <span className="text-[11px] text-[var(--color-text-muted)]">
                              N/A
                            </span>
                          )}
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
