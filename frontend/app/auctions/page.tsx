"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Filter,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import PublicHeader from "@/components/layout/PublicHeader";
import AuctionCard from "@/components/auctions/AuctionCard";
import { Card } from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import {
  CategoryItem,
  PastSaleItem,
  PublicAuctionListItem,
  getPublicCategories,
  listPastSales,
  listPublicAuctions,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15";

function AuctionsCatalogContent() {
  const searchParams = useSearchParams();
  const initialView =
    searchParams.get("view") === "past-sales" ? "past-sales" : "active";
  const initialCategory = searchParams.get("category_id") || "";

  const [view, setView] = useState<"active" | "past-sales">(initialView);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [auctionType, setAuctionType] = useState("");
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [auctions, setAuctions] = useState<PublicAuctionListItem[]>([]);
  const [pastSales, setPastSales] = useState<PastSaleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const limit = 12;

  useEffect(() => {
    getPublicCategories()
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (view === "past-sales") {
        const res = await listPastSales({
          category_id: categoryId ? Number(categoryId) : undefined,
          search: search.trim() || undefined,
          page,
          limit,
        });
        setPastSales(res.data?.items || []);
        setTotal(res.data?.total || 0);
      } else {
        const res = await listPublicAuctions({
          status: statusFilter || undefined,
          category_id: categoryId ? Number(categoryId) : undefined,
          auction_type: auctionType || undefined,
          search: search.trim() || undefined,
          page,
          limit,
        });
        setAuctions(res.data?.items || []);
        setTotal(res.data?.total || 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load auctions.");
    } finally {
      setLoading(false);
    }
  }, [auctionType, categoryId, page, search, statusFilter, view]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const filterControls = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search lot title or brand..."
          className={`${INPUT_CLASS} pl-9`}
        />
      </div>

      <select
        value={categoryId}
        onChange={(e) => {
          setCategoryId(e.target.value);
          setPage(1);
        }}
        className={INPUT_CLASS}
        aria-label="Filter by department"
      >
        <option value="">All Departments</option>
        {categories.map((cat) => (
          <option key={cat.category_id} value={String(cat.category_id)}>
            {cat.category_name}
          </option>
        ))}
      </select>

      {view === "active" && (
        <>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={INPUT_CLASS}
            aria-label="Filter by status"
          >
            <option value="">Live &amp; Upcoming</option>
            <option value="LIVE">Live Now</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <select
            value={auctionType}
            onChange={(e) => {
              setAuctionType(e.target.value);
              setPage(1);
            }}
            className={INPUT_CLASS}
            aria-label="Filter by auction type"
          >
            <option value="">All Formats</option>
            <option value="Open-bid">Open-bid</option>
            <option value="First-price sealed">First-price sealed</option>
            <option value="Second-price sealed">Second-price sealed</option>
            <option value="Buy Now">Buy Now</option>
          </select>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <PublicHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[var(--color-accent)] uppercase">
              Auction Catalogue
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--color-primary)]">
              {view === "past-sales" ? "Realized Past Sales" : "Curated Lots"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
              <button
                type="button"
                onClick={() => {
                  setView("active");
                  setPage(1);
                }}
                className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === "active"
                    ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                }`}
              >
                Active &amp; Upcoming
              </button>
              <button
                type="button"
                onClick={() => {
                  setView("past-sales");
                  setPage(1);
                }}
                className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === "past-sales"
                    ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                }`}
              >
                Past Sales
              </button>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </Button>
          </div>
        </div>

        {/* Desktop Filter Bar */}
        <Card className="mt-6 hidden p-4 lg:block">{filterControls}</Card>

        {/* Mobile Quick Search */}
        <div className="mt-4 lg:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search lots..."
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>
        </div>

        {/* Mobile Filter Bottom Sheet */}
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-[var(--color-secondary)]/45"
              onClick={() => setMobileFilterOpen(false)}
            />
            <div className="fixed inset-x-0 bottom-0 rounded-t-[var(--radius-md)] border-t border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-drawer)]">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                  <Filter className="h-4 w-4 text-[var(--color-accent)]" />
                  Filter Catalogue
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="rounded-[var(--radius-sm)] p-1 text-[var(--color-text-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterControls}
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("");
                    setCategoryId("");
                    setAuctionType("");
                    setPage(1);
                  }}
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setMobileFilterOpen(false)}
                >
                  Apply Filters
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="mt-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full" />
              ))}
            </div>
          ) : error ? (
            <Card className="p-8 text-center">
              <p className="text-sm text-[var(--color-error)]">{error}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadData}
                className="mt-4"
              >
                Retry
              </Button>
            </Card>
          ) : view === "past-sales" ? (
            pastSales.length === 0 ? (
              <Card className="p-10 text-center text-sm text-[var(--color-text-secondary)]">
                No past sales match the selected filters.
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                        <th className="px-5 py-3">Lot</th>
                        <th className="px-5 py-3">Department</th>
                        <th className="px-5 py-3">Method</th>
                        <th className="px-5 py-3">Base Price</th>
                        <th className="px-5 py-3">Realized Price</th>
                        <th className="px-5 py-3">Sold At</th>
                        <th className="px-5 py-3 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {pastSales.map((sale) => (
                        <tr key={sale.result_id} className="hover:bg-[var(--color-bg)]">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-[var(--color-text)]">
                              {sale.title}
                            </p>
                            {sale.brand && (
                              <p className="text-xs text-[var(--color-text-secondary)]">
                                {sale.brand}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-[var(--color-text-secondary)]">
                            {sale.category_name}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status="SOLD" label={sale.sale_method.replace(/_/g, " ")} />
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-[var(--color-text-secondary)]">
                            {formatCurrency(sale.base_price)}
                          </td>
                          <td className="px-5 py-3.5 font-semibold tabular-nums text-[var(--color-primary)]">
                            {formatCurrency(sale.sale_price)}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                            {formatDateTime(sale.sold_at)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              href={`/auctions/${sale.auction_id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:text-[var(--color-accent)]"
                            >
                              View
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          ) : auctions.length === 0 ? (
            <Card className="p-10 text-center">
              <p className="text-sm font-medium text-[var(--color-text)]">
                No auctions matched your search criteria.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  setCategoryId("");
                  setAuctionType("");
                  setPage(1);
                }}
                className="mt-4"
              >
                Clear Filters
              </Button>
            </Card>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {auctions.map((auction) => (
                <AuctionCard key={auction.auction_id} auction={auction} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!loading && total > limit && (
            <div className="mt-6 flex items-center justify-between border-t border-[var(--color-border)] pt-4 text-sm">
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Page {page} of {totalPages} ({total} total lots)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function AuctionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <div className="mx-auto max-w-7xl space-y-4">
            <Skeleton className="h-12 w-64" />
            <Skeleton className="h-80 w-full" />
          </div>
        </div>
      }
    >
      <AuctionsCatalogContent />
    </Suspense>
  );
}
