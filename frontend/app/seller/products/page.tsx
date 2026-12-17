"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  FileCheck2,
  Gavel,
  MailCheck,
  Package,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import DocumentUploadPanel from "@/components/DocumentUploadPanel";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  CategoryItem,
  ExpertItem,
  ProductItem,
  createAuction,
  createProduct,
  deleteProduct,
  getAvailableExperts,
  getMyProducts,
  getProductById,
  getPublicCategories,
  requestProductVerification,
  updateProduct,
} from "@/lib/api";
import { formatCurrency, formatDateTime, toDatetimeLocalInput } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function SellerProductsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [experts, setExperts] = useState<ExpertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  // Create / Edit Product Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [condition, setCondition] = useState<"NEW" | "MINT" | "USED">("MINT");
  const [description, setDescription] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);

  // Detail & Documents / Verification Modal
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [selectedExpertId, setSelectedExpertId] = useState("");
  const [verifyConfirmOpen, setVerifyConfirmOpen] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  // Delete confirm
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Quick Create Auction Draft Modal from approved product
  const [auctionProduct, setAuctionProduct] = useState<ProductItem | null>(null);
  const [aucType, setAucType] = useState<
    "Open-bid" | "First-price sealed" | "Second-price sealed" | "Buy Now"
  >("Open-bid");
  const [basePrice, setBasePrice] = useState("");
  const [minIncrement, setMinIncrement] = useState("50");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [depositPct, setDepositPct] = useState("10");
  const [entryFee, setEntryFee] = useState("0");
  const [proxyEnabled, setProxyEnabled] = useState(true);
  const [antiSniping, setAntiSniping] = useState(true);
  const [buyNowEnabled, setBuyNowEnabled] = useState(false);
  const [buyNowPrice, setBuyNowPrice] = useState("");
  const [creatingAuction, setCreatingAuction] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        getMyProducts({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        }),
        getPublicCategories(),
      ]);
      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load products",
        description: err instanceof Error ? err.message : "Error fetching lots.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadProducts();
    }, 0);
    if (user.kyc_status === "APPROVED") {
      getAvailableExperts()
        .then((res) => setExperts(res.data || []))
        .catch(() => {});
    }
    return () => window.clearTimeout(id);
  }, [loadProducts, user]);

  function openCreateModal() {
    setEditingProduct(null);
    setCategoryId(categories[0] ? String(categories[0].category_id) : "");
    setTitle("");
    setBrand("");
    setSerialNumber("");
    setCondition("MINT");
    setDescription("");
    setFormOpen(true);
  }

  function openEditModal(p: ProductItem) {
    setEditingProduct(p);
    setCategoryId(String(p.category_id));
    setTitle(p.title);
    setBrand(p.brand || "");
    setSerialNumber(p.serial_number || "");
    setCondition(p.condition);
    setDescription(p.description);
    setFormOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.product_id, {
          category_id: Number(categoryId),
          title: title.trim(),
          brand: brand.trim() || null,
          serial_number: serialNumber.trim() || null,
          condition,
          description: description.trim(),
        });
        toast({ title: "Product updated", variant: "success" });
      } else {
        const res = await createProduct({
          category_id: Number(categoryId),
          title: title.trim(),
          brand: brand.trim() || null,
          serial_number: serialNumber.trim() || null,
          condition,
          description: description.trim(),
        });
        toast({
          title: "Product created",
          description: "Upload documents and select an expert to verify.",
          variant: "success",
        });
        if (res.data) {
          const detail = await getProductById(res.data.product_id);
          setSelectedProduct(detail.data || res.data);
        }
      }
      setFormOpen(false);
      await loadProducts();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Could not save product.",
        variant: "error",
      });
    } finally {
      setSavingProduct(false);
    }
  }

  async function openDetailModal(productId: string | number) {
    try {
      const res = await getProductById(productId);
      setSelectedProduct(res.data || null);
      setSelectedExpertId(experts[0] ? String(experts[0].expert_id) : "");
    } catch (err) {
      toast({
        title: "Failed to load lot details",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    }
  }

  async function handleRequestVerification() {
    if (!selectedProduct || !selectedExpertId) return;
    setSendingVerify(true);
    try {
      await requestProductVerification(
        selectedProduct.product_id,
        Number(selectedExpertId)
      );
      toast({
        title: "Verification link sent to expert",
        description: "The selected specialist has received a 72-hour appraisal email.",
        variant: "success",
      });
      setVerifyConfirmOpen(false);
      await openDetailModal(selectedProduct.product_id);
      await loadProducts();
    } catch (err) {
      toast({
        title: "Verification request failed",
        description: err instanceof ApiError ? err.message : "Unable to dispatch email.",
        variant: "error",
      });
    } finally {
      setSendingVerify(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingProduct) return;
    setDeleting(true);
    try {
      await deleteProduct(deletingProduct.product_id);
      toast({ title: "Product deleted", variant: "success" });
      setDeletingProduct(null);
      await loadProducts();
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "Cannot delete product.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  async function openCreateAuctionForProduct(p: ProductItem) {
    try {
      const detailRes = await getProductById(p.product_id);
      const detail = detailRes.data || p;
      setAuctionProduct(detail);
      const approvedReq = detail.verification_requests?.find(
        (v) => v.expert_decision === "APPROVED"
      );
      setBasePrice(approvedReq?.estimated_min_price || "100");
      setStartTime(toDatetimeLocalInput(new Date(Date.now() + 15 * 60 * 1000)));
      setEndTime(toDatetimeLocalInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
    } catch (err) {
      toast({
        title: "Unable to prepare auction",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    }
  }

  async function handleCreateAuctionDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!auctionProduct) return;
    const approvedReq = auctionProduct.verification_requests?.find(
      (v) => v.expert_decision === "APPROVED"
    );
    if (!approvedReq) {
      toast({ title: "No approved verification request found", variant: "error" });
      return;
    }
    setCreatingAuction(true);
    try {
      await createAuction({
        product_request_id: Number(approvedReq.product_request_id),
        auction_type: aucType,
        base_price: Number(basePrice),
        minimum_bid_increment: Number(minIncrement || 0),
        start_time: new Date(startTime).toISOString(),
        end_time: new Date(endTime).toISOString(),
        security_deposit_percentage: Number(depositPct || 0),
        entry_fee: Number(entryFee || 0),
        proxy_bidding_enabled: aucType === "Open-bid" ? proxyEnabled : false,
        anti_sniping_enabled: antiSniping,
        buy_now_enabled: buyNowEnabled,
        buy_now_price: buyNowEnabled ? Number(buyNowPrice) : null,
      });
      toast({
        title: "Auction draft created",
        description: "Publish it from Seller Auctions when ready.",
        variant: "success",
      });
      setAuctionProduct(null);
    } catch (err) {
      toast({
        title: "Auction creation failed",
        description: err instanceof ApiError ? err.message : "Invalid auction settings.",
        variant: "error",
      });
    } finally {
      setCreatingAuction(false);
    }
  }

  const isKycApproved = user?.kyc_status === "APPROVED";

  return (
    <DashboardShell
      user={user}
      pageTitle="My Consigned Products"
      pageSubtitle="Add lots, attach supporting evidence, request specialist verification, and launch auctions."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          {!isKycApproved && (
            <Card className="border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[var(--color-text)]">
                  <AlertCircle className="h-4 w-4 text-[var(--color-warning)]" />
                  KYC approval is required before adding products or requesting expert verification.
                </span>
                <Link href="/kyc" className="font-semibold text-[var(--color-primary)] underline">
                  Complete KYC →
                </Link>
              </div>
            </Card>
          )}

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className={`${INPUT_CLASS} w-56 pl-9`}
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`${INPUT_CLASS} w-52`}
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PENDING_THIRD_PARTY_VERIFICATION">Pending Expert</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="UNLISTED">Unlisted</option>
              </select>
            </div>

            <Button
              type="button"
              variant="primary"
              disabled={!isKycApproved}
              onClick={openCreateModal}
            >
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </div>

          {products.length === 0 ? (
            <Card className="p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
              <p className="mt-2 text-sm font-medium text-[var(--color-text)]">
                No products found.
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Add your first item, upload media &amp; certificates, and submit it to an independent expert.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Condition</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Updated</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {products.map((p) => (
                      <tr key={p.product_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-[var(--color-text)]">{p.title}</p>
                          {p.brand && (
                            <p className="text-xs text-[var(--color-text-secondary)]">{p.brand}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {p.category_name}
                        </td>
                        <td className="px-5 py-3.5 text-xs">{p.condition}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {formatDateTime(p.updated_at)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => openDetailModal(p.product_id)}
                            >
                              <FileCheck2 className="h-3.5 w-3.5" />
                              Inspect / Verify
                            </Button>
                            {["DRAFT", "REJECTED"].includes(p.status) && isKycApproved && (
                              <>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openEditModal(p)}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  onClick={() => setDeletingProduct(p)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                            {p.status === "APPROVED" && p.listed && isKycApproved && (
                              <Button
                                type="button"
                                variant="accent"
                                size="sm"
                                onClick={() => openCreateAuctionForProduct(p)}
                              >
                                <Gavel className="h-3.5 w-3.5" />
                                Create Auction
                              </Button>
                            )}
                          </div>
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

      {/* Add / Edit Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProduct ? "Edit Product" : "Consign New Product"}
        size="md"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Department *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={INPUT_CLASS}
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
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Condition *
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as "NEW" | "MINT" | "USED")}
                className={INPUT_CLASS}
              >
                <option value="NEW">New</option>
                <option value="MINT">Mint</option>
                <option value="USED">Used</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
              Lot Title *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 1968 Omega Speedmaster Professional"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Brand / Maker
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Serial / Edition Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
              Detailed Description &amp; Provenance *
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingProduct}>
              {editingProduct ? "Save Changes" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Product Detail, Documents & Verification Modal */}
      <Modal
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct?.title || "Product Inspection"}
        subtitle={
          selectedProduct
            ? `Status: ${selectedProduct.status.replace(/_/g, " ")} · Remaining Resubmissions: ${selectedProduct.remaining_resubmissions}`
            : undefined
        }
        size="lg"
      >
        {selectedProduct && (
          <div className="space-y-5">
            {selectedProduct.remarks && (
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-text)]">
                <strong>Latest Remarks:</strong> {selectedProduct.remarks}
              </div>
            )}

            <DocumentUploadPanel
              category="PRODUCT"
              entityName="PRODUCT"
              entityId={selectedProduct.product_id}
              readOnly={!["DRAFT", "REJECTED"].includes(selectedProduct.status)}
              title="Product Media & Provenance Documents"
            />

            {/* Expert Verification Request */}
            {["DRAFT", "REJECTED"].includes(selectedProduct.status) && isKycApproved && (
              <Card className="p-4">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                  <MailCheck className="h-4 w-4 text-[var(--color-accent)]" />
                  Request Independent Expert Verification
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  Select an available specialist. The system dispatches an encrypted 72-hour verification email automatically.
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <select
                    value={selectedExpertId}
                    onChange={(e) => setSelectedExpertId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Choose an available expert...</option>
                    {experts.map((exp) => (
                      <option key={exp.expert_id} value={String(exp.expert_id)}>
                        {exp.name} ({exp.email})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={!selectedExpertId}
                    onClick={() => setVerifyConfirmOpen(true)}
                  >
                    Send Verification Request
                  </Button>
                </div>
              </Card>
            )}

            {/* Verification History */}
            {(selectedProduct.verification_requests || []).length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                  Verification History
                </h3>
                <div className="space-y-2">
                  {selectedProduct.verification_requests?.map((vr) => (
                    <Card key={vr.product_request_id} className="p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--color-text)]">
                          {vr.expert_name} ({vr.expert_email})
                        </span>
                        <StatusBadge status={vr.expert_decision} />
                      </div>
                      {vr.estimated_min_price && vr.estimated_max_price && (
                        <p className="mt-1 font-medium text-[var(--color-primary)] tabular-nums">
                          Valuation: {formatCurrency(vr.estimated_min_price)} –{" "}
                          {formatCurrency(vr.estimated_max_price)}
                        </p>
                      )}
                      {vr.remarks && (
                        <p className="mt-1 text-[var(--color-text-secondary)]">{vr.remarks}</p>
                      )}
                      <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                        Requested: {formatDateTime(vr.created_at)} · Token Expires:{" "}
                        {formatDateTime(vr.token_expires_at)}
                      </p>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create Auction Draft Modal */}
      <Modal
        open={Boolean(auctionProduct)}
        onClose={() => setAuctionProduct(null)}
        title="Configure Auction Draft"
        subtitle={auctionProduct?.title}
        size="md"
      >
        <form onSubmit={handleCreateAuctionDraft} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Auction Type
              </label>
              <select
                value={aucType}
                onChange={(e) => setAucType(e.target.value as typeof aucType)}
                className={INPUT_CLASS}
              >
                <option value="Open-bid">Open-bid</option>
                <option value="First-price sealed">First-price sealed</option>
                <option value="Second-price sealed">Second-price sealed</option>
                <option value="Buy Now">Buy Now</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Base Price *
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Min Bid Increment
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={minIncrement}
                onChange={(e) => setMinIncrement(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Security Deposit %
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={depositPct}
                onChange={(e) => setDepositPct(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Entry Fee
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Start Time *
              </label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                End Time *
              </label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            {aucType === "Open-bid" && (
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={proxyEnabled}
                  onChange={(e) => setProxyEnabled(e.target.checked)}
                />
                Allow Proxy Bidding
              </label>
            )}
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={antiSniping}
                onChange={(e) => setAntiSniping(e.target.checked)}
              />
              Enable Anti-Sniping (last 30s extends 2m)
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={buyNowEnabled}
                onChange={(e) => setBuyNowEnabled(e.target.checked)}
              />
              Enable Buy Now
            </label>
          </div>

          {buyNowEnabled && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Buy Now Price *
              </label>
              <input
                type="number"
                required
                min={basePrice || "1"}
                step="0.01"
                value={buyNowPrice}
                onChange={(e) => setBuyNowPrice(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setAuctionProduct(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creatingAuction}>
              <CheckCircle2 className="h-4 w-4" />
              Save Auction Draft
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={verifyConfirmOpen}
        onClose={() => setVerifyConfirmOpen(false)}
        onConfirm={handleRequestVerification}
        loading={sendingVerify}
        title="Dispatch Expert Verification Email"
        description="This submits your product for third-party authentication and sends a secure 72-hour appraisal link to the selected expert."
        confirmLabel="Send Request"
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Product"
        description={`Delete "${deletingProduct?.title}" permanently?`}
        confirmLabel="Delete"
        variant="danger"
      />
    </DashboardShell>
  );
}
