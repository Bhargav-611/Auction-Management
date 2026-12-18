import { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { ApiError, getAdminReports } from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface ReportsPayload {
  summary: {
    total_gmv: string;
    total_commission_revenue: string;
    total_settled_payouts: string;
    sold_auctions: number;
    unsold_auctions: number;
  };
  sales_by_category: Array<{
    category_id: string | number;
    category_name: string;
    order_count: number;
    gross_volume: string;
    commission_earned: string;
  }>;
  transactions_breakdown: Array<{
    transaction_type: string;
    status: string;
    count: number;
    total_amount: string;
  }>;
}

export default function AdminReportsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [report, setReport] = useState<ReportsPayload | null>(null);
  const [fetching, setFetching] = useState(true);

  const loadReports = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getAdminReports();
      if (res.data) setReport(res.data);
    } catch (err) {
      toast({
        title: "Failed to load analytics",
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
      void loadReports();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadReports]);

  return (
    <DashboardShell
      user={user}
      pageTitle="Revenue & Analytics"
      pageSubtitle="Gross merchandise volume, category performance, and transaction breakdowns."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="flex justify-end">
            <Button variant="secondary" size="sm" onClick={loadReports}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Reports
            </Button>
          </div>

          {fetching || !report ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Total GMV
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tabular-nums text-[var(--color-primary)]">
                    {formatCurrency(report.summary.total_gmv)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Commission Revenue
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tabular-nums text-[var(--color-success)]">
                    {formatCurrency(report.summary.total_commission_revenue)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Settled Seller Payouts
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tabular-nums text-[var(--color-text)]">
                    {formatCurrency(report.summary.total_settled_payouts)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Auction Clearance
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tabular-nums text-[var(--color-text)]">
                    {report.summary.sold_auctions} sold /{" "}
                    {report.summary.unsold_auctions} unsold
                  </p>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-5 py-3.5">
                    <BarChart3 className="h-4 w-4 text-[var(--color-primary)]" />
                    <h2 className="text-sm font-semibold text-[var(--color-text)]">
                      Sales by Category
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase text-[var(--color-text-secondary)]">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Category</th>
                          <th className="px-4 py-2.5 font-semibold">Orders</th>
                          <th className="px-4 py-2.5 font-semibold">Gross Volume</th>
                          <th className="px-4 py-2.5 font-semibold">Commission</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {report.sales_by_category.map((row) => (
                          <tr key={row.category_id}>
                            <td className="px-4 py-2.5 font-medium text-[var(--color-text)]">
                              {row.category_name}
                            </td>
                            <td className="px-4 py-2.5 tabular-nums">
                              {row.order_count}
                            </td>
                            <td className="px-4 py-2.5 tabular-nums">
                              {formatCurrency(row.gross_volume)}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-[var(--color-primary)] tabular-nums">
                              {formatCurrency(row.commission_earned)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="overflow-hidden">
                  <div className="border-b border-[var(--color-border)] px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-[var(--color-text)]">
                      Transaction Breakdown
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase text-[var(--color-text-secondary)]">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Type</th>
                          <th className="px-4 py-2.5 font-semibold">Status</th>
                          <th className="px-4 py-2.5 font-semibold">Count</th>
                          <th className="px-4 py-2.5 font-semibold">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {report.transactions_breakdown.map((row, idx) => (
                          <tr key={`${row.transaction_type}_${row.status}_${idx}`}>
                            <td className="px-4 py-2.5 font-medium text-[var(--color-text)]">
                              {row.transaction_type.replace(/_/g, " ")}
                            </td>
                            <td className="px-4 py-2.5">
                              <StatusBadge status={row.status} />
                            </td>
                            <td className="px-4 py-2.5 tabular-nums">{row.count}</td>
                            <td className="px-4 py-2.5 font-semibold tabular-nums text-[var(--color-primary)]">
                              {formatCurrency(row.total_amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
