"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, Search } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  ProductItem,
  VerificationRequestItem,
  adminUnlistProduct,
  getAdminProducts,
  getAdminVerificationRequests,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminProductsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"products" | "verifications">("products");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [verifications, setVerifications] = useState<VerificationRequestItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [unlisting, setUnlisting] = useState<ProductItem | null>(null);
  const [remarks, setRemarks] = useState("");
  const [unlistBusy, setUnlistBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, vRes] = await Promise.all([
        getAdminProducts({ search: search.trim() || undefined, limit: 50 }),
        getAdminVerificationRequests({ search: search.trim() || undefined, limit: 50 }),
      ]);
      setProducts(pRes.data?.items || []);
      setVerifications(vRes.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load catalog monitor",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData, user]);

  async function handleUnlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unlisting) return;
    setUnlistBusy(true);
    try {
      await adminUnlistProduct(unlisting.product_id, remarks.trim());
      toast({ title: "Product unlisted", variant: "success" });
      setUnlisting(null);
      setRemarks("");
      await loadData();
    } catch (err) {
      toast({
        title: "Unlist failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setUnlistBusy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Products & Expert Reports"
      pageSubtitle="Monitor seller products, review third-party appraisal reports, and unlist policy-violating lots."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
              <button
                type="button"
                onClick={() => setTab("products")}
                className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                  tab === "products"
                    ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                    : "text-[var(--color-text-secondary)]"
                }`}
              >
                Products ({products.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("verifications")}
                className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                  tab === "verifications"
                    ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                    : "text-[var(--color-text-secondary)]"
                }`}
              >
                Verification Reports ({verifications.length})
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or expert..."
                className={`${INPUT_CLASS} w-64 pl-9`}
              />
            </div>
          </div>

          {tab === "products" ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Seller</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Listed</th>
                      <th className="px-5 py-3 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {products.map((p) => (
                      <tr key={p.product_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5 font-medium">
                          {p.title}
                          {p.brand && (
                            <p className="text-xs text-[var(--color-text-secondary)]">{p.brand}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          @{p.seller_username}
                        </td>
                        <td className="px-5 py-3.5 text-xs">{p.category_name}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {p.listed ? "Yes" : "Unlisted"}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {p.status !== "UNLISTED" && (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => setUnlisting(p)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Unlist
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Expert</th>
                      <th className="px-5 py-3">Decision</th>
                      <th className="px-5 py-3">Estimated Range</th>
                      <th className="px-5 py-3">Remarks</th>
                      <th className="px-5 py-3 text-right">Requested</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {verifications.map((v) => (
                      <tr key={v.product_request_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5 font-medium">{v.product_title}</td>
                        <td className="px-5 py-3.5 text-xs">
                          {v.expert_name}
                          <p className="text-[var(--color-text-secondary)]">{v.expert_email}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={v.expert_decision} />
                        </td>
                        <td className="px-5 py-3.5 text-xs tabular-nums">
                          {v.estimated_min_price
                            ? `${formatCurrency(v.estimated_min_price)} – ${formatCurrency(v.estimated_max_price)}`
                            : "—"}
                        </td>
                        <td className="max-w-xs truncate px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {v.remarks || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs text-[var(--color-text-secondary)]">
                          {formatDateTime(v.created_at)}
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

      <Modal
        open={Boolean(unlisting)}
        onClose={() => setUnlisting(null)}
        title="Unlist Suspicious Product"
        subtitle={unlisting?.title}
        size="sm"
      >
        <form onSubmit={handleUnlistSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Moderation Remarks *</label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setUnlisting(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={unlistBusy}>
              Confirm Unlist
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
