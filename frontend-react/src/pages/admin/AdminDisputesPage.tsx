import { useCallback, useEffect, useState } from "react";
import { Gavel, Scale } from "lucide-react";
import {
  ApiError,
  DisputeItem,
  adminInterveneDispute,
  getAdminDisputes,
  openProtectedDocument,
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

export default function AdminDisputesPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [fetching, setFetching] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState<DisputeItem | null>(null);
  const [nextStatus, setNextStatus] = useState<
    "IN_REVIEW" | "EVIDENCE_REQUIRED" | "RESOLVED" | "REJECTED"
  >("IN_REVIEW");
  const [remarks, setRemarks] = useState("");
  const [refundBuyer, setRefundBuyer] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadDisputes = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getAdminDisputes({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setDisputes(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch (err) {
      toast({
        title: "Failed to load disputes",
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
      void loadDisputes();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadDisputes]);

  function openIntervention(d: DisputeItem) {
    setSelected(d);
    setNextStatus("IN_REVIEW");
    setRemarks(d.admin_remarks || "");
    setRefundBuyer(false);
  }

  async function handleConfirmIntervention() {
    if (!selected) return;
    setSaving(true);
    try {
      await adminInterveneDispute(selected.dispute_id, {
        status: nextStatus,
        remarks: remarks.trim(),
        refund_buyer: nextStatus === "RESOLVED" ? refundBuyer : false,
      });
      toast({
        title: `Dispute updated to ${nextStatus}`,
        variant: "success",
      });
      setConfirmOpen(false);
      setSelected(null);
      await loadDisputes();
    } catch (err) {
      toast({
        title: "Intervention failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Dispute Resolution"
      pageSubtitle="Review evidence dossiers, intervene on escalated disputes and process buyer refunds."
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
                placeholder="Search subject or party..."
                className="w-60 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter dispute status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              >
                <option value="">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="EVIDENCE_REQUIRED">Evidence Required</option>
                <option value="RESOLVED">Resolved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {total} case(s)
            </p>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : disputes.length === 0 ? (
            <Card className="p-10 text-center">
              <Scale className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No disputes matched
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Case</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Parties</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Updated</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {disputes.map((d) => (
                      <tr key={d.dispute_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3 font-mono font-semibold text-[var(--color-text)]">
                          #{d.dispute_id}
                          {d.order_id && (
                            <span className="block font-sans text-[11px] font-normal text-[var(--color-text-secondary)]">
                              Order #{d.order_id}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {d.subject}
                          </p>
                          <p className="line-clamp-1 text-[11px] text-[var(--color-text-secondary)]">
                            {d.description}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          @{d.raiser_username} vs @{d.respondent_username}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={d.status} />
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {formatDateTime(d.updated_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openIntervention(d)}
                          >
                            <Gavel className="h-3.5 w-3.5" />
                            Intervene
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
        title={selected ? `Admin Intervention — Case #${selected.dispute_id}` : "Dispute"}
        subtitle={selected?.subject}
        size="lg"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4">
              <p className="text-[var(--color-text)]">{selected.description}</p>
              {selected.evidence && selected.evidence.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-2.5">
                  {selected.evidence.map((doc) => (
                    <Button
                      key={doc.document_id}
                      variant="secondary"
                      size="sm"
                      onClick={() => openProtectedDocument(doc.document_id)}
                    >
                      {doc.document_label || doc.document_type}
                    </Button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Resolution Status *
              </label>
              <select
                value={nextStatus}
                onChange={(e) =>
                  setNextStatus(
                    e.target.value as
                      | "IN_REVIEW"
                      | "EVIDENCE_REQUIRED"
                      | "RESOLVED"
                      | "REJECTED"
                  )
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
              >
                <option value="IN_REVIEW">In Review</option>
                <option value="EVIDENCE_REQUIRED">Evidence Required</option>
                <option value="RESOLVED">Resolved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            {nextStatus === "RESOLVED" && selected.order_id && (
              <label className="flex items-center gap-2 font-medium text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={refundBuyer}
                  onChange={(e) => setRefundBuyer(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                Refund buyer &amp; reverse seller payout and platform commission
              </label>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Administrative Remarks *
              </label>
              <textarea
                required
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Document administrative ruling or requested evidence..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
              <Button
                variant="secondary"
                onClick={() => setSelected(null)}
              >
                Cancel
              </Button>
              <Button
                variant={nextStatus === "REJECTED" ? "danger" : "primary"}
                onClick={() => {
                  if (!remarks.trim()) {
                    toast({
                      title: "Remarks required",
                      variant: "warning",
                    });
                    return;
                  }
                  setConfirmOpen(true);
                }}
              >
                Apply Decision
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmIntervention}
        title={`Finalize dispute as ${nextStatus}?`}
        description="Both parties will be notified immediately of this administrative intervention."
        confirmLabel="Confirm Decision"
        variant={nextStatus === "REJECTED" ? "danger" : "primary"}
        loading={saving}
      />
    </DashboardShell>
  );
}
