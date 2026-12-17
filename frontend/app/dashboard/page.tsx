"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Bookmark,
  Gavel,
  MapPin,
  Package,
  Scale,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AuthUser,
  DashboardData,
  getCurrentUser,
  getMyDashboard,
  logoutUser,
} from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadSession() {
      try {
        const meRes = await getCurrentUser();
        if (cancelled || !meRes.data) return;
        setUser(meRes.data);

        if (meRes.data.role === "USER") {
          const dashRes = await getMyDashboard();
          if (!cancelled && dashRes.data) {
            setDashboard(dashRes.data);
          }
        }
      } catch {
        if (!cancelled) {
          router.replace("/auth");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadSession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleLogout() {
    await logoutUser();
    toast({ title: "Signed out successfully", variant: "success" });
    router.push("/auth");
  }

  const stats = dashboard?.stats;

  const metricCards = stats
    ? [
        { label: "Total Products", value: stats.total_products, icon: Package },
        { label: "Active Participations", value: stats.active_participations, icon: Gavel },
        { label: "Total Bids Placed", value: stats.total_bids, icon: TrendingUp },
        { label: "Saved Addresses", value: stats.addresses_count, icon: MapPin },
        { label: "Watchlist Lots", value: stats.watchlist_count, icon: Bookmark },
        { label: "Purchase Orders", value: stats.purchase_orders, icon: ShoppingBag },
        { label: "Open Disputes", value: stats.open_disputes, icon: Scale },
        { label: "Notifications", value: stats.notifications_count, icon: Bell },
      ]
    : [];

  return (
    <DashboardShell
      user={user}
      pageTitle="Account Overview"
      pageSubtitle="Monitor verification status, bidding activity, and saved delivery addresses."
      onLogout={handleLogout}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : !user ? null : (
        <div className="space-y-6">
          {/* Profile Summary Card */}
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[var(--color-primary)]">
                  Welcome, {user.legal_first_name} {user.legal_last_name || ""}
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  @{user.username} · {user.email} · {user.mobile_no}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <StatusBadge status={user.role} />
                <StatusBadge status={user.status} />
                <StatusBadge
                  status={user.kyc_status}
                  label={`KYC: ${user.kyc_status.replace(/_/g, " ")}`}
                />
              </div>
            </div>
          </Card>

          {/* Metrics Grid */}
          {stats && (
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {metricCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Card key={card.label} className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                        {card.label}
                      </span>
                      <Icon className="h-4 w-4 text-[var(--color-accent)]" />
                    </div>
                    <div className="tabular-nums mt-2 text-2xl font-semibold text-[var(--color-text)]">
                      {card.value}
                    </div>
                  </Card>
                );
              })}
            </section>
          )}

          {/* Quick Actions */}
          {user.role === "USER" && (
            <section className="grid gap-4 sm:grid-cols-2">
              <Card className="flex items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      KYC &amp; Private Documents
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                      Submit bank verification and upload private identity proofs.
                    </p>
                  </div>
                </div>
                <Link
                  href="/kyc"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                >
                  Open
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Card>

              <Card className="flex items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      Delivery Addresses
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                      Manage shipping locations for won lots and insured dispatch.
                    </p>
                  </div>
                </div>
                <Link
                  href="/addresses"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                >
                  Manage
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Card>
            </section>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
