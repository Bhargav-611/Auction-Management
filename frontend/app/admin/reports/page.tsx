"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, BarChart3, Search } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import { AuditLogItem, getAdminAuditLogs, getAdminReports } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminReportsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [reports, setReports] = useState<{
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
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditSearch, setAuditSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, logRes] = await Promise.all([
        getAdminReports(),
        getAdminAuditLogs({ search: auditSearch.trim() || undefined }),
      ]);
      setReports(repRes.data || null);
      setAuditLogs(logRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load reports & audit trail",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [auditSearch, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData, user]);

  return (
    <DashboardShell
      user={user}
      pageTitle="Reports & Audit Logs"
      pageSubtitle="Revenue analytics by department, transaction totals, and live system audit log."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {reports && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">Total GMV</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--color-primary)]">
                    {formatCurrency(reports.summary.total_gmv)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">Commission Revenue</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--color-success)]">
                    {formatCurrency(reports.summary.total_commission_revenue)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">Settled Payouts</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {formatCurrency(reports.summary.total_settled_payouts)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">Sold Auctions</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {reports.summary.sold_auctions}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-[var(--color-text-secondary)]">Unsold Auctions</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {reports.summary.unsold_auctions}
                  </p>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-5 py-3.5">
                    <BarChart3 className="h-4 w-4 text-[var(--color-accent)]" />
                    <h2 className="text-sm font-semibold">Sales by Department</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] uppercase">
                          <th className="px-4 py-2.5">Department</th>
                          <th className="px-4 py-2.5">Orders</th>
                          <th className="px-4 py-2.5">Volume</th>
                          <th className="px-4 py-2.5 text-right">Commission</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {reports.sales_by_category.map((row) => (
                          <tr key={row.category_id}>
                            <td className="px-4 py-2.5 font-medium">{row.category_name}</td>
                            <td className="px-4 py-2.5 tabular-nums">{row.order_count}</td>
                            <td className="px-4 py-2.5 tabular-nums">
                              {formatCurrency(row.gross_volume)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-medium tabular-nums text-[var(--color-success)]">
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
                    <h2 className="text-sm font-semibold">Transactions Breakdown</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] uppercase">
                          <th className="px-4 py-2.5">Type</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Count</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {reports.transactions_breakdown.map((t, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2.5 font-medium">
                              {t.transaction_type.replace(/_/g, " ")}
                            </td>
                            <td className="px-4 py-2.5">{t.status}</td>
                            <td className="px-4 py-2.5 tabular-nums">{t.count}</td>
                            <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                              {formatCurrency(t.total_amount)}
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

          {/* Audit Logs Section */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--color-accent)]" />
                <h2 className="text-sm font-semibold">System Audit Logs ({auditLogs.length})</h2>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter audit logs..."
                  className={`${INPUT_CLASS} w-64 pl-9`}
                />
              </div>
            </div>

            {auditLogs.length === 0 ? (
              <div className="p-6 text-xs text-[var(--color-text-secondary)]">
                No audit events recorded in the current server session yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] uppercase">
                      <th className="px-4 py-2.5">Actor</th>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-4 py-2.5">Entity</th>
                      <th className="px-4 py-2.5">Details</th>
                      <th className="px-4 py-2.5 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {auditLogs.map((log) => (
                      <tr key={log.log_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-4 py-2.5 font-medium">
                          {log.actor} ({log.actor_role})
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--color-primary)]">
                          {log.action}
                        </td>
                        <td className="px-4 py-2.5">
                          {log.entity_type} {log.entity_id ? `#${log.entity_id}` : ""}
                        </td>
                        <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-[var(--color-text-secondary)]">
                          {log.details ? JSON.stringify(log.details) : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[var(--color-text-secondary)]">
                          {formatDateTime(log.at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
