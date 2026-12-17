"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Briefcase,
  CreditCard,
  Gavel,
  MapPin,
  Package,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Store,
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
        if (meRes.data.role === "ADMIN") {
          router.replace("/admin");
          return;
        }
        setUser(meRes.data);
        const dashRes = await getMyDashboard();
        if (!cancelled && dashRes.data) {
          setDashboard(dashRes.data);
        }
      } catch {
        if (!cancelled) {
          router.replace("/auth?mode=login");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadSession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleLogout() {
    await logoutUser();
    toast({ title: "Signed out successfully", variant: "success" });
    router.push("/auth?mode=login");
  }

  const stats = dashboard?.stats;

  const metricCards = stats
    ? [
        { label: "Active Participations", value: stats.active_participations, icon: Gavel, href: "/buyer/bids" },
        { label: "Auctions Won", value: stats.auctions_won, icon: TrendingUp, href: "/orders?tab=purchase" },
        { label: "Total Bids Placed", value: stats.total_bids, icon: Store, href: "/buyer/bids" },
        { label: "Purchase Orders", value: stats.purchase_orders, icon: ShoppingBag, href: "/orders?tab=purchase" },
        { label: "Consigned Products", value: stats.total_products, icon: Package, href: "/seller/products" },
        { label: "Sale Orders", value: stats.sale_orders, icon: Briefcase, href: "/orders?tab=sale" },
        { label: "Open Disputes", value: stats.open_disputes, icon: Scale, href: "/disputes" },
        { label: "Notifications", value: stats.notifications_count, icon: Bell, href: "/notifications" },
      ]
    : [];

  const quickActions = [
    {
      title: "Browse Live & Upcoming Auctions",
      desc: "Explore expert-verified lots, register deposits, and bid in real time.",
      href: "/auctions",
      cta: "Explore",
      icon: Store,
    },
    {
      title: "Consign & Verify a Product",
      desc: "Upload photos, request third-party appraisal, and launch an auction.",
      href: "/seller/products",
      cta: "Manage Lots",
      icon: Package,
    },
    {
      title: "Orders, Payments & Shipping",
      desc: "Complete winner payments, submit courier tracking, and track settlements.",
      href: "/orders?tab=purchase",
      cta: "View Orders",
      icon: CreditCard,
    },
    {
      title: "KYC & Delivery Addresses",
      desc: "Keep your identity verification, bank payout details, and addresses up to date.",
      href: user?.kyc_status === "APPROVED" ? "/addresses" : "/kyc",
      cta: user?.kyc_status === "APPROVED" ? "Addresses" : "Complete KYC",
      icon: user?.kyc_status === "APPROVED" ? MapPin : ShieldCheck,
    },
  ];

  return (
    <DashboardShell
      user={user}
      pageTitle="Member Overview"
      pageSubtitle="Buyer bids, seller consignments, orders, and account verification."
      onLogout={handleLogout}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : !user ? null : (
        <div className="space-y-6">
          {/* KYC Reminder Banner */}
          {user.kyc_status !== "APPROVED" && (
            <Card className="border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      KYC Verification Required to Bid or Consign
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Current status: {user.kyc_status.replace(/_/g, " ")}. Complete KYC approval to participate in auctions or submit products.
                    </p>
                  </div>
                </div>
                <Link
                  href="/kyc"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-inverse)]"
                >
                  Open KYC
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          )}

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
                  <Link key={card.label} href={card.href} className="block">
                    <Card className="p-5 transition-colors hover:border-[var(--color-border-strong)]">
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
                  </Link>
                );
              })}
            </section>
          )}

          {/* Quick Actions */}
          <section className="grid gap-4 sm:grid-cols-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Card key={action.title} className="flex items-center justify-between gap-4 p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        {action.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                        {action.desc}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={action.href}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
                  >
                    {action.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Card>
              );
            })}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
