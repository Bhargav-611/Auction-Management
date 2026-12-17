"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, Lock, ShieldCheck } from "lucide-react";
import PublicHeader from "@/components/layout/PublicHeader";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { CategoryItem, getPublicCategories } from "@/lib/api";

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Specialist Authentication",
    description:
      "Every consigned lot undergoes independent third-party provenance verification and valuation prior to listing.",
  },
  {
    icon: Lock,
    title: "Escrowed Settlement",
    description:
      "Security deposits and winner balances are governed by transparent escrow and insured post-payment dispatch.",
  },
  {
    icon: Award,
    title: "KYC-Verified Participants",
    description:
      "Verified buyer and seller identities uphold fair bidding, anti-sniping protections, and clear dispute resolution.",
  },
];

export default function Home() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicCategories()
      .then((res) => {
        if (!cancelled) {
          setCategories(res.data || []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setCatError(
            err instanceof Error ? err.message : "Unable to load categories."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCats(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <PublicHeader />

      <main>
        {/* Editorial Hero */}
        <section className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
                Curated Heritage &amp; Collectible Auctions
              </p>
              <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[var(--color-primary)] sm:text-5xl sm:leading-[1.12]">
                Authenticate, bid, and settle rare objects with clarity.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--color-text-secondary)]">
                A specialist-led auction house connecting verified collectors
                and consignors across timepieces, fine art, numismatics, and
                historic instruments.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/auth?mode=register"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-5 py-2.5 text-sm font-medium text-[var(--color-text-inverse)] transition-colors hover:bg-[var(--color-primary-hover)]"
                >
                  Create Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/auth?mode=login"
                  className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)]"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Trust Pillars */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card key={pillar.title} className="p-6">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                    {pillar.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    {pillar.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Active Auction Categories */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[var(--color-primary)]">
                Specialist Departments
              </h2>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                Active consignment categories and transparent commission rates.
              </p>
            </div>
          </div>

          <Card className="overflow-hidden">
            {loadingCats ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : catError ? (
              <div className="p-6 text-sm text-[var(--color-text-secondary)]">
                {catError}
              </div>
            ) : categories.length === 0 ? (
              <div className="p-6 text-sm text-[var(--color-text-secondary)]">
                No active auction departments available at the moment.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Department</th>
                      <th className="px-5 py-3">Commission Rate</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {categories.map((cat) => (
                      <tr
                        key={cat.category_id}
                        className="transition-colors hover:bg-[var(--color-bg)]"
                      >
                        <td className="px-5 py-3.5 font-medium text-[var(--color-text)]">
                          {cat.category_name}
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-[var(--color-text-secondary)]">
                          {cat.commission_percentage !== null
                            ? `${cat.commission_percentage}%`
                            : "Platform Default"}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-success)]">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      </main>
    </div>
  );
}
