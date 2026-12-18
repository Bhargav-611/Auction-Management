import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Eye, FileCheck2, XCircle } from "lucide-react";
import {
  AdminKycItem,
  ApiError,
  getAdminKycDetail,
  getAdminKycList,
  openProtectedDocument,
  reviewAdminKyc,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminKycPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [items, setItems] = useState<AdminKycItem[]>([]);
  const [total, setTotal] = useState(0);
  const [fetching, setFetching] = useState(true);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState<AdminKycItem | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [confirmDecision, setConfirmDecision] = useState<
    "APPROVED" | "REJECTED" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);

  const loadList = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getAdminKycList({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setItems(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch (err) {
      toast({
        title: "Failed to load KYC queue",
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
      void loadList();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadList]);

  async function openReview(kycId: string | number) {
    setLoadingDetail(true);
    setRemarks("");
    try {
      const res = await getAdminKycDetail(kycId);
      if (res.data) {
        setSelected(res.data);
        setRemarks(res.data.admin_remarks || "");
      }
    } catch (err) {
      toast({
        title: "Could not load dossier",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleConfirmDecision() {
    if (!selected || !confirmDecision) return;
    setSubmitting(true);
    try {
      await reviewAdminKyc(selected.kyc_id, {
        status: confirmDecision,
        admin_remarks: remarks.trim() || null,
      });
      toast({
        title:
          confirmDecision === "APPROVED"
            ? "KYC approved"
            : "KYC rejected & re-upload requested",
        variant: confirmDecision === "APPROVED" ? "success" : "info",
      });
      setConfirmDecision(null);
      setSelected(null);
      await loadList();
    } catch (err) {
      toast({
        title: "Review submission failed",
        description: err instanceof ApiError ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="KYC Verification Queue"
      pageSubtitle="Inspect identity dossiers, verify bank coordinates and approve or reject submissions."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search username or email..."
                className="w-60 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter KYC status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending Review</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {total} submission(s)
            </p>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : items.length === 0 ? (
            <Card className="p-10 text-center">
              <FileCheck2 className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No KYC records match current filters
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Applicant</th>
                      <th className="px-4 py-3 font-semibold">Bank Holder / IFSC</th>
                      <th className="px-4 py-3 font-semibold">Resubmissions</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Updated</th>
                      <th className="px-4 py-3 text-right font-semibold">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {items.map((item) => (
                      <tr key={item.kyc_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {item.legal_first_name} {item.legal_last_name || ""}{" "}
                            <span className="font-normal text-[var(--color-text-secondary)]">
                              (@{item.username})
                            </span>
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {item.email} • {item.mobile_no}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--color-text)]">
                            {item.account_holder_name}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                            {item.ifsc_code}
                          </p>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[var(--color-text-secondary)]">
                          {item.remaining_resubmissions} left
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={item.kyc_status} />
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {formatDateTime(item.updated_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={loadingDetail}
                            onClick={() => openReview(item.kyc_id)}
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
            </Card>
          )}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `KYC Dossier #${selected.kyc_id}` : "KYC Review"}
        subtitle={
          selected
            ? `${selected.legal_first_name} (${selected.email})`
            : undefined
        }
        size="lg"
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="grid gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:grid-cols-3">
              <div>
                <p className="text-[var(--color-text-secondary)]">Account Holder</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text)]">
                  {selected.account_holder_name}
                </p>
              </div>
              <div>
                <p className="text-[var(--color-text-secondary)]">IFSC Code</p>
                <p className="mt-0.5 font-mono font-semibold text-[var(--color-text)]">
                  {selected.ifsc_code}
                </p>
              </div>
              <div>
                <p className="text-[var(--color-text-secondary)]">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={selected.kyc_status} />
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Private Uploaded Documents ({selected.documents?.length || 0})
              </h3>
              {!selected.documents || selected.documents.length === 0 ? (
                <p className="text-[var(--color-text-secondary)]">
                  No documents attached.
                </p>
              ) : (
                <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                  {selected.documents.map((doc) => (
                    <div
                      key={doc.document_id}
                      className="flex items-center justify-between px-3.5 py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-[var(--color-text)]">
                          {doc.document_label || doc.document_type}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-muted)]">
                          {formatDateTime(doc.created_at)}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openProtectedDocument(doc.document_id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View File
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selected.kyc_status === "PENDING" && (
              <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    Admin Remarks (mandatory on rejection)
                  </label>
                  <textarea
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Specify any discrepancies or approval notes..."
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
                <div className="flex justify-end gap-2.5">
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (!remarks.trim()) {
                        toast({
                          title: "Rejection remarks required",
                          description: "State what document or detail needs correction.",
                          variant: "warning",
                        });
                        return;
                      }
                      setConfirmDecision("REJECTED");
                    }}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject & Request Re-upload
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => setConfirmDecision("APPROVED")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve KYC
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        onClose={() => setConfirmDecision(null)}
        onConfirm={handleConfirmDecision}
        title={
          confirmDecision === "APPROVED" ? "Approve user KYC?" : "Reject user KYC?"
        }
        description={
          confirmDecision === "APPROVED"
            ? "Approving unlocks auction bidding and seller product listing for this account."
            : "Rejecting notifies the user with your remarks so they can re-submit corrected documents."
        }
        confirmLabel={confirmDecision === "APPROVED" ? "Approve" : "Reject"}
        variant={confirmDecision === "APPROVED" ? "primary" : "danger"}
        loading={submitting}
      />
    </DashboardShell>
  );
}
