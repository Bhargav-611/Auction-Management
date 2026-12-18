import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  FileCheck2,
  FolderTree,
  Gavel,
  RefreshCw,
  Scale,
  ShoppingBag,
  Users,
} from "lucide-react";
import {
  AdminDashboardStats,
  ApiError,
  AuditLogItem,
  getAdminAuditLogs,
  getAdminDashboard,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminDashboardPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const [auditSearch, setAuditSearch] = useState("");
  const [auditEntity, setAuditEntity] = useState("");

  const loadData = useCallback(async () => {
    setFetching(true);
    try {
      const [dashRes, logRes] = await Promise.all([
        getAdminDashboard(),
        getAdminAuditLogs({
          entity_type: auditEntity || undefined,
          search: auditSearch.trim() || undefined,
        }),
      ]);
      if (dashRes.data) setStats(dashRes.data);
      setAuditLogs(logRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load admin overview",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [auditEntity, auditSearch, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadData]);

  return (
    <DashboardShell
      user={user}
      pageTitle="Admin Operations Center"
      pageSubtitle="Live platform telemetry, pending review queues and immutable audit trail."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Compact KPI summary table / strip */}
          {fetching && !stats ? (
            <Skeleton className="h-28 w-full" />
          ) : (
            stats && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                    <span>Pending KYC Reviews</span>
                    <FileCheck2 className="h-4 w-4 text-[var(--color-warning)]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-text)]">
                    {stats.pending_kyc}
                  </p>
                  <Link
                    to="/admin/kyc"
                    className="mt-1 inline-block text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                  >
                    Review queue ({stats.verified_users} verified / {stats.total_users} users)
                  </Link>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                    <span>Live & Upcoming Auctions</span>
                    <Gavel className="h-4 w-4 text-[var(--color-primary)]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-text)]">
                    {stats.live_auctions} live / {stats.upcoming_auctions} upcoming
                  </p>
                  <Link
                    to="/admin/auctions"
                    className="mt-1 inline-block text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                  >
                    Monitor {stats.completed_auctions} completed lots
                  </Link>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                    <span>Gross Merchandise Value</span>
                    <BarChart3 className="h-4 w-4 text-[var(--color-accent)]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-primary)]">
                    {formatCurrency(stats.total_gmv)}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                    Commission: {formatCurrency(stats.total_commission)}
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                    <span>Open Disputes & Settlements</span>
                    <Scale className="h-4 w-4 text-[var(--color-error)]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--color-text)]">
                    {stats.open_disputes} disputes
                  </p>
                  <Link
                    to="/admin/disputes"
                    className="mt-1 inline-block text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                  >
                    {stats.pending_settlements} pending payouts • {stats.total_orders} orders
                  </Link>
                </Card>
              </div>
            )
          )}

          {/* Quick Operations Navigation */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/kyc"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                <FileCheck2 className="h-3.5 w-3.5" /> KYC Queue
              </Link>
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                <Users className="h-3.5 w-3.5" /> Users
              </Link>
              <Link
                to="/admin/experts"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                <Award className="h-3.5 w-3.5" /> Experts
              </Link>
              <Link
                to="/admin/categories"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                <FolderTree className="h-3.5 w-3.5" /> Categories
              </Link>
              <Link
                to="/admin/orders"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                <ShoppingBag className="h-3.5 w-3.5" /> Orders
              </Link>
            </div>
          </Card>

          {/* Audit Logs Table */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--color-primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    Platform Audit Logs
                  </h2>
                  <p className="text-[11px] text-[var(--color-text-secondary)]">
                    Recent administrative and system security events
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search actor or action..."
                  className="w-48 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
                <select
                  value={auditEntity}
                  onChange={(e) => setAuditEntity(e.target.value)}
                  aria-label="Filter entity type"
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                >
                  <option value="">All Entities</option>
                  <option value="KYC">KYC</option>
                  <option value="USER">USER</option>
                  <option value="PRODUCT">PRODUCT</option>
                  <option value="AUCTION">AUCTION</option>
                  <option value="DISPUTE">DISPUTE</option>
                  <option value="SETTINGS">SETTINGS</option>
                </select>
                <Button variant="secondary" size="sm" onClick={loadData}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Timestamp</th>
                    <th className="px-4 py-3 font-semibold">Actor</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                    <th className="px-4 py-3 font-semibold">Entity</th>
                    <th className="px-4 py-3 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-[var(--color-text-secondary)]"
                      >
                        No audit entries matching filters.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.log_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-2.5 whitespace-nowrap text-[var(--color-text-secondary)]">
                          {formatDateTime(log.at)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="font-medium text-[var(--color-text)]">
                            {log.actor}
                          </span>
                          <span className="ml-1.5 text-[10px] text-[var(--color-text-muted)]">
                            ({log.actor_role})
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={log.action} />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[var(--color-text-secondary)]">
                          {log.entity_type}
                          {log.entity_id ? ` #${log.entity_id}` : ""}
                        </td>
                        <td className="max-w-xs truncate px-4 py-2.5 text-[11px] text-[var(--color-text-secondary)]">
                          {log.details ? JSON.stringify(log.details) : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
