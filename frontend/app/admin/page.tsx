"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CreditCard,
  Gavel,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import { AdminDashboardStats, getAdminDashboard } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function AdminDashboardPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getAdminDashboard()
      .then((res) => setStats(res.data || null))
      .catch((err) => {
        toast({
          title: "Failed to load admin overview",
          description: err instanceof Error ? err.message : "Error.",
          variant: "error",
        });
      })
      .finally(() => setLoading(false));
  }, [toast, user]);

  const cards = stats
    ? [
        { label: "Total GMV", value: formatCurrency(stats.total_gmv), icon: BarChart3, href: "/admin/reports" },
        { label: "Platform Commission", value: formatCurrency(stats.total_commission), icon: CreditCard, href: "/admin/finance" },
        { label: "Pending KYC Reviews", value: stats.pending_kyc, icon: ShieldCheck, href: "/admin/kyc" },
        { label: "Live Auctions", value: stats.live_auctions, icon: Gavel, href: "/admin/auctions" },
        { label: "Upcoming Auctions", value: stats.upcoming_auctions, icon: Activity, href: "/admin/auctions" },
        { label: "Pending Expert Verifications", value: stats.pending_verification_products, icon: Package, href: "/admin/products" },
        { label: "Pending Settlements", value: stats.pending_settlements, icon: ShoppingBag, href: "/admin/orders" },
        { label: "Open Disputes", value: stats.open_disputes, icon: ShieldAlert, href: "/admin/disputes" },
      ]
    : [];

  return (
    <DashboardShell
      user={user}
      pageTitle="Admin Console"
      pageSubtitle="Platform oversight for KYC, specialists, auctions, escrow finance, disputes, and audit logs."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <Link key={c.label} href={c.href} className="block">
                  <Card className="p-5 transition-colors hover:border-[var(--color-border-strong)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                        {c.label}
                      </span>
                      <Icon className="h-4 w-4 text-[var(--color-accent)]" />
                    </div>
                    <div className="tabular-nums mt-2 text-2xl font-semibold text-[var(--color-text)]">
                      {c.value}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {stats && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Platform Snapshot
              </h2>
              <div className="mt-4 grid gap-4 text-xs sm:grid-cols-4">
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
                  <p className="text-[var(--color-text-secondary)]">Registered Users</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {stats.total_users} ({stats.verified_users} verified)
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
                  <p className="text-[var(--color-text-secondary)]">Consigned Products</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {stats.total_products}
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
                  <p className="text-[var(--color-text-secondary)]">Completed Auctions</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {stats.completed_auctions}
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
                  <p className="text-[var(--color-text-secondary)]">Total Orders</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {stats.total_orders}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/admin/kyc"
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                >
                  <Users className="h-3.5 w-3.5" />
                  Review KYC Queue
                  <ArrowRight className="h-3 w-3" />
                </Link>
                <Link
                  href="/admin/reports"
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                >
                  Reports &amp; Audit Logs
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
