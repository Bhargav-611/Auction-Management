import React, { useCallback, useEffect, useState } from "react";
import { Ban, FileCheck2, Package } from "lucide-react";
import {
  ApiError,
  ProductItem,
  VerificationRequestItem,
  adminUnlistProduct,
  getAdminProducts,
  getAdminVerificationRequests,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminProductsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"products" | "verifications">("products");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [requests, setRequests] = useState<VerificationRequestItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [unlistTarget, setUnlistTarget] = useState<ProductItem | null>(null);
  const [remarks, setRemarks] = useState("");
  const [unlisting, setUnlisting] = useState(false);

  const loadData = useCallback(async () => {
    setFetching(true);
    try {
      const [prodRes, reqRes] = await Promise.all([
        getAdminProducts({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          limit: 50,
        }),
        getAdminVerificationRequests({
          search: search.trim() || undefined,
          limit: 50,
        }),
      ]);
      setProducts(prodRes.data?.items || []);
      setRequests(reqRes.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load inventory",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [statusFilter, search, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadData]);

  async function handleUnlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unlistTarget) return;
    setUnlisting(true);
    try {
      await adminUnlistProduct(unlistTarget.product_id, remarks.trim());
      toast({ title: "Product unlisted", variant: "success" });
      setUnlistTarget(null);
      setRemarks("");
      await loadData();
    } catch (err) {
      toast({
        title: "Could not unlist product",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setUnlisting(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Products & Verifications"
      pageSubtitle="Review seller inventory, expert appraisals and compliance unlisting."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant={tab === "products" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("products")}
              >
                <Package className="h-3.5 w-3.5" />
                Products ({products.length})
              </Button>
              <Button
                variant={tab === "verifications" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("verifications")}
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                Verification Requests ({requests.length})
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or seller..."
                className="w-56 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              {tab === "products" && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter product status"
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
                >
                  <option value="">All Statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="PENDING_THIRD_PARTY_VERIFICATION">
                    Pending Verification
                  </option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="UNLISTED">Unlisted</option>
                </select>
              )}
            </div>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : tab === "products" ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Seller</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {products.map((p) => (
                      <tr key={p.product_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {p.title}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            #{p.product_id} • {p.condition}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          @{p.seller_username || p.user_id}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {p.category_name || p.category_id}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {p.status !== "UNLISTED" && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setUnlistTarget(p);
                                setRemarks("");
                              }}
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
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Request</th>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Expert</th>
                      <th className="px-4 py-3 font-semibold">Valuation</th>
                      <th className="px-4 py-3 font-semibold">Decision</th>
                      <th className="px-4 py-3 font-semibold">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {requests.map((r) => (
                      <tr
                        key={r.product_request_id}
                        className="hover:bg-[var(--color-background)]"
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-[var(--color-text)]">
                          #{r.product_request_id}
                        </td>
                        <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                          {r.product_title || `Product #${r.product_id}`}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {r.expert_name || `Expert #${r.expert_id}`}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[var(--color-text)]">
                          {r.estimated_min_price
                            ? `${formatCurrency(r.estimated_min_price)} – ${formatCurrency(
                                r.estimated_max_price
                              )}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.expert_decision} />
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {formatDateTime(r.updated_at)}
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
        open={Boolean(unlistTarget)}
        onClose={() => setUnlistTarget(null)}
        title="Unlist Product"
        subtitle={unlistTarget?.title}
      >
        <form onSubmit={handleUnlistSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Compliance Reason *
            </label>
            <textarea
              required
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Explain why this listing is being pulled..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUnlistTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={unlisting}>
              Confirm Unlist
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
