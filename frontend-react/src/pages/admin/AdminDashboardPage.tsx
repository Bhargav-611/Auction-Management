import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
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
import { AdminDashboardStats, ApiError, getAdminDashboard } from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminDashboardPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [fetching, setFetching] = useState(true);

  const loadData = useCallback(async () => {
    setFetching(true);
    try {
      const dashRes = await getAdminDashboard();
      if (dashRes.data) setStats(dashRes.data);
    } catch (err) {
      toast({
        title: "Failed to load admin overview",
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
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadData]);

  return (
    <DashboardShell
      user={user}
      pageTitle="Admin Operations Center"
      pageSubtitle="Live platform telemetry and pending review queues."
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
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                  <FolderTree className="h-3.5 w-3.5" /> Categories & Profile
                </Link>
                <Link
                  to="/admin/orders"
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" /> Orders
                </Link>
              </div>
              <Button variant="secondary" size="sm" onClick={loadData}>
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
