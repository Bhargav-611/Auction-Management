import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileCheck2,
  Package,
  Pencil,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  ApiError,
  CategoryItem,
  ExpertItem,
  ProductItem,
  VerificationRequestItem,
  createProduct,
  deleteProduct,
  getAvailableExperts,
  getMyProducts,
  getProductById,
  getProductVerificationHistory,
  getPublicCategories,
  requestProductVerification,
  updateProduct,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DocumentUploadPanel from "@/components/documents/DocumentUploadPanel";
import { useToast } from "@/components/ui/ToastProvider";

export default function SellerProductsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [experts, setExperts] = useState<ExpertItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brand, setBrand] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [condition, setCondition] = useState<"NEW" | "MINT" | "USED">("MINT");
  const [description, setDescription] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);

  // Documents modal
  const [docsProduct, setDocsProduct] = useState<ProductItem | null>(null);

  // Verification modal
  const [verifyProduct, setVerifyProduct] = useState<ProductItem | null>(null);
  const [selectedExpertId, setSelectedExpertId] = useState("");
  const [sendingVerify, setSendingVerify] = useState(false);
  const [history, setHistory] = useState<VerificationRequestItem[]>([]);
  const [historyProduct, setHistoryProduct] = useState<ProductItem | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user || user.kyc_status !== "APPROVED") {
      setFetching(false);
      return;
    }
    setFetching(true);
    try {
      const [prodRes, catRes, expRes] = await Promise.all([
        getMyProducts({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        }),
        getPublicCategories(),
        getAvailableExperts(),
      ]);
      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
      setExperts(expRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load inventory",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [user, statusFilter, search, toast]);

  useEffect(() => {
    if (!user || user.kyc_status !== "APPROVED") return;
    const id = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadAll]);

  function openCreate() {
    setEditingProduct(null);
    setTitle("");
    setCategoryId(categories[0] ? String(categories[0].category_id) : "");
    setBrand("");
    setSerialNumber("");
    setCondition("MINT");
    setDescription("");
    setFormOpen(true);
  }

  function openEdit(product: ProductItem) {
    setEditingProduct(product);
    setTitle(product.title);
    setCategoryId(String(product.category_id));
    setBrand(product.brand || "");
    setSerialNumber(product.serial_number || "");
    setCondition(product.condition);
    setDescription(product.description);
    setFormOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) {
      toast({ title: "Select a category", variant: "warning" });
      return;
    }
    setSavingProduct(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.product_id, {
          category_id: Number(categoryId),
          title: title.trim(),
          brand: brand.trim() || null,
          serial_number: serialNumber.trim() || null,
          description: description.trim(),
          condition,
        });
        toast({ title: "Product updated", variant: "success" });
        setFormOpen(false);
      } else {
        const res = await createProduct({
          category_id: Number(categoryId),
          title: title.trim(),
          brand: brand.trim() || null,
          serial_number: serialNumber.trim() || null,
          description: description.trim(),
          condition,
        });
        toast({
          title: "Product created",
          description: "Upload photographs & authenticity documents next.",
          variant: "success",
        });
        setFormOpen(false);
        if (res.data) {
          setDocsProduct(res.data);
        }
      }
      await loadAll();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Check product inputs.",
        variant: "error",
      });
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleOpenDocs(product: ProductItem) {
    try {
      const res = await getProductById(product.product_id);
      setDocsProduct(res.data || product);
    } catch {
      setDocsProduct(product);
    }
  }

  function openVerifyModal(product: ProductItem) {
    setVerifyProduct(product);
    setSelectedExpertId(experts[0] ? String(experts[0].expert_id) : "");
  }

  async function handleRequestVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyProduct || !selectedExpertId) return;
    setSendingVerify(true);
    try {
      await requestProductVerification(
        verifyProduct.product_id,
        Number(selectedExpertId)
      );
      toast({
        title: "Verification request dispatched",
        description: "The selected specialist received a secure verification link.",
        variant: "success",
      });
      setVerifyProduct(null);
      await loadAll();
    } catch (err) {
      toast({
        title: "Verification request failed",
        description:
          err instanceof ApiError
            ? err.message
            : "Ensure product has images and your KYC is approved.",
        variant: "error",
      });
    } finally {
      setSendingVerify(false);
    }
  }

  async function openHistoryModal(product: ProductItem) {
    setHistoryProduct(product);
    setLoadingHistory(true);
    try {
      const res = await getProductVerificationHistory(product.product_id);
      setHistory(res.data || []);
    } catch (err) {
      toast({
        title: "Could not load history",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget.product_id);
      toast({ title: "Product deleted", variant: "success" });
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast({
        title: "Could not delete product",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Seller Products"
      pageSubtitle="Register lots, upload provenance files, and request expert authentication."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : user.kyc_status !== "APPROVED" ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-6">
          <div className="flex items-start gap-3 text-[var(--color-warning)]">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                KYC Verification Required
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Seller lot listing requires <strong>Approved KYC</strong>. Current KYC
                status: <strong>{user.kyc_status.replace(/_/g, " ")}</strong>.
              </p>
            </div>
          </div>
          <Link
            to="/kyc"
            className="inline-flex min-h-[36px] items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-xs font-medium text-[var(--color-text-inverse)]"
          >
            Complete KYC
          </Link>
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or brand..."
                className="w-56 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter product status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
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
            </div>
            <Button onClick={openCreate} disabled={user.kyc_status !== "APPROVED"}>
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <Card className="p-10 text-center">
              <Package className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No seller products found
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Add your first item, upload images, and send it to an expert for authentication.
              </p>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {products.map((p) => {
                const canEdit = p.status === "DRAFT" || p.status === "REJECTED";
                const canVerify = p.status === "DRAFT" || p.status === "REJECTED";
                return (
                  <Card key={p.product_id} className="flex flex-col justify-between p-5">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-secondary)]">
                            {p.category_name || `Category #${p.category_id}`} • {p.condition}
                          </p>
                          <h3 className="truncate text-base font-semibold text-[var(--color-text)]">
                            {p.title}
                          </h3>
                        </div>
                        <StatusBadge status={p.status} />
                      </div>

                      <p className="line-clamp-2 text-xs text-[var(--color-text-secondary)]">
                        {p.description}
                      </p>

                      {p.remarks && (
                        <p className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
                          Remarks: <strong className="text-[var(--color-text)]">{p.remarks}</strong>
                        </p>
                      )}

                      <div className="flex flex-wrap gap-3 text-[11px] text-[var(--color-text-muted)]">
                        {p.brand && <span>Brand: {p.brand}</span>}
                        {p.serial_number && <span>Serial: {p.serial_number}</span>}
                        <span>Resubmissions left: {p.remaining_resubmissions}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenDocs(p)}
                      >
                        Documents
                      </Button>
                      {canEdit && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      )}
                      {canVerify && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => openVerifyModal(p)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Verify
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openHistoryModal(p)}
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        Reports
                      </Button>
                      {p.status === "DRAFT" && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProduct ? "Edit Product" : "New Seller Product"}
        subtitle="Provide accurate specifications before expert authentication."
        size="lg"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Patek Philippe Calatrava 1968"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Category *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={String(c.category_id)}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Condition *
              </label>
              <select
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as "NEW" | "MINT" | "USED")
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                <option value="NEW">New</option>
                <option value="MINT">Mint</option>
                <option value="USED">Used</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Brand / Maker
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Serial / Reference Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Provenance & Condition Description *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingProduct}>
              {editingProduct ? "Update Product" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Product Documents Modal */}
      <Modal
        open={Boolean(docsProduct)}
        onClose={() => setDocsProduct(null)}
        title={docsProduct ? `Documents — ${docsProduct.title}` : "Product Documents"}
        subtitle="Upload crisp photographs and certificates of authenticity before requesting verification."
        size="lg"
      >
        {docsProduct && (
          <DocumentUploadPanel
            category="PRODUCT"
            entityName="PRODUCT"
            entityId={docsProduct.product_id}
            uniqueByType
            repeatableTypes={["PRODUCT_IMAGE", "PRODUCT_VIDEO"]}
            alwaysExcludeTypes={["EXPERT_VERIFICATION_REPORT"]}
            readOnly={
              docsProduct.status !== "DRAFT" && docsProduct.status !== "REJECTED"
            }
            title="Lot Photographs & Certificates"
          />
        )}
      </Modal>

      {/* Request Verification Modal */}
      <Modal
        open={Boolean(verifyProduct)}
        onClose={() => setVerifyProduct(null)}
        title="Request Expert Verification"
        subtitle={verifyProduct?.title}
      >
        <form onSubmit={handleRequestVerification} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Assign Available Specialist *
            </label>
            <select
              required
              value={selectedExpertId}
              onChange={(e) => setSelectedExpertId(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            >
              <option value="">Select expert</option>
              {experts.map((ex) => (
                <option key={ex.expert_id} value={String(ex.expert_id)}>
                  {ex.name} ({ex.email})
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">
            An encrypted 72-hour authentication link will be emailed automatically to the
            selected expert. You will be notified upon completion.
          </p>
          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setVerifyProduct(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={sendingVerify}>
              <Send className="h-4 w-4" />
              Dispatch Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Verification History Modal */}
      <Modal
        open={Boolean(historyProduct)}
        onClose={() => setHistoryProduct(null)}
        title={
          historyProduct
            ? `Verification History — ${historyProduct.title}`
            : "Verification History"
        }
        size="lg"
      >
        {loadingHistory ? (
          <Skeleton className="h-32 w-full" />
        ) : history.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--color-text-secondary)]">
            No verification requests submitted for this item yet.
          </p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div
                key={item.product_request_id}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--color-text)]">
                      Request #{item.product_request_id} • {item.expert_name || `Expert #${item.expert_id}`}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      Created {formatDateTime(item.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={item.expert_decision} />
                </div>
                {(item.estimated_min_price || item.estimated_max_price) && (
                  <p className="mt-2 font-medium text-[var(--color-primary)] tabular-nums">
                    Valuation: {formatCurrency(item.estimated_min_price)} —{" "}
                    {formatCurrency(item.estimated_max_price)}
                  </p>
                )}
                {item.remarks && (
                  <p className="mt-1.5 text-[var(--color-text-secondary)]">
                    Notes: {item.remarks}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete draft product?"
        description={
          <span>
            This permanently deletes <strong>{deleteTarget?.title}</strong>. This action
            cannot be undone.
          </span>
        }
        confirmLabel="Delete Product"
        variant="danger"
        loading={deleting}
      />
    </DashboardShell>
  );
}
