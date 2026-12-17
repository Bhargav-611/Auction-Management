"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Eye, FileText, Search, XCircle } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AdminKycItem,
  ApiError,
  getAdminKycDetail,
  getAdminKycList,
  openProtectedDocument,
  reviewAdminKyc,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminKycPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [items, setItems] = useState<AdminKycItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<AdminKycItem | null>(null);
  const [remarks, setRemarks] = useState("");
  const [pendingReviewDecision, setPendingReviewDecision] = useState<
    "APPROVED" | "REJECTED" | null
  >(null);
  const [reviewing, setReviewing] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminKycList({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setItems(res.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load KYC queue",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadList();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadList, user]);

  async function openReviewModal(kycId: string | number) {
    try {
      const res = await getAdminKycDetail(kycId);
      setDetail(res.data || null);
      setRemarks(res.data?.admin_remarks || "");
    } catch (err) {
      toast({
        title: "Unable to load KYC detail",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    }
  }

  async function handleConfirmReview() {
    if (!detail || !pendingReviewDecision) return;
    if (pendingReviewDecision === "REJECTED" && !remarks.trim()) {
      toast({ title: "Rejection remarks are required", variant: "warning" });
      setPendingReviewDecision(null);
      return;
    }
    setReviewing(true);
    try {
      await reviewAdminKyc(detail.kyc_id, {
        status: pendingReviewDecision,
        admin_remarks: remarks.trim() || null,
      });
      toast({
        title: `KYC ${pendingReviewDecision.toLowerCase()}`,
        variant: "success",
      });
      setPendingReviewDecision(null);
      setDetail(null);
      await loadList();
    } catch (err) {
      toast({
        title: "Review failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setReviewing(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="KYC Verification Queue"
      pageSubtitle="Inspect identity documents, bank details, and approve or reject member applications."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search username or email..."
                className={`${INPUT_CLASS} w-64 pl-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${INPUT_CLASS} w-48`}
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <Card className="overflow-hidden">
            {items.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
                No KYC records match the filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Applicant</th>
                      <th className="px-5 py-3">Bank Account / IFSC</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Resubmissions</th>
                      <th className="px-5 py-3">Submitted</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {items.map((item) => (
                      <tr key={item.kyc_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-[var(--color-text)]">
                            {item.legal_first_name} {item.legal_last_name || ""} (@{item.username})
                          </p>
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            {item.email} · {item.mobile_no}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          <p className="font-medium">{item.account_holder_name}</p>
                          <code className="font-mono text-[var(--color-text-secondary)]">
                            {item.ifsc_code}
                          </code>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={item.kyc_status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs tabular-nums">
                          {item.remaining_resubmissions} left
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {formatDateTime(item.updated_at)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => openReviewModal(item.kyc_id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `KYC #${detail.kyc_id} — @${detail.username}` : "KYC Inspection"}
        subtitle={detail ? `${detail.email} · IFSC: ${detail.ifsc_code}` : undefined}
        size="lg"
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-xs sm:grid-cols-2">
              <p>
                <strong>Legal Name:</strong> {detail.legal_first_name} {detail.legal_last_name || ""}
              </p>
              <p>
                <strong>Account Holder:</strong> {detail.account_holder_name}
              </p>
              <p>
                <strong>IFSC:</strong> <code className="font-mono">{detail.ifsc_code}</code>
              </p>
              <p>
                <strong>Status:</strong> <StatusBadge status={detail.kyc_status} />
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                Uploaded Private KYC Documents ({detail.documents?.length || 0})
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {(detail.documents || []).map((doc) => (
                  <button
                    key={doc.document_id}
                    type="button"
                    onClick={() => openProtectedDocument(doc.document_id)}
                    className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium hover:border-[var(--color-primary)]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                      {doc.document_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-[var(--color-primary)]">Open</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                Admin Review Remarks (required when rejecting)
              </label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Reason for rejection or internal verification note..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            {detail.kyc_status === "PENDING" && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setPendingReviewDecision("REJECTED")}
                >
                  <XCircle className="h-4 w-4" />
                  Reject KYC
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setPendingReviewDecision("APPROVED")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve KYC
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingReviewDecision)}
        onClose={() => setPendingReviewDecision(null)}
        onConfirm={handleConfirmReview}
        loading={reviewing}
        title={`Confirm KYC ${pendingReviewDecision === "APPROVED" ? "Approval" : "Rejection"}`}
        description={`Proceed with marking @${detail?.username}'s KYC as ${pendingReviewDecision}?`}
        confirmLabel={pendingReviewDecision === "APPROVED" ? "Approve" : "Reject"}
        variant={pendingReviewDecision === "APPROVED" ? "primary" : "danger"}
      />
    </DashboardShell>
  );
}
