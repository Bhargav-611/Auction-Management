import React, { useCallback, useEffect, useState } from "react";
import { Award, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  ApiError,
  ExpertItem,
  createAdminExpert,
  deleteAdminExpert,
  getAdminExperts,
  updateAdminExpert,
  activateAdminExpert,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminExpertsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [experts, setExperts] = useState<ExpertItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [search, setSearch] = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpertItem | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ExpertItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [activateTarget, setActivateTarget] = useState<ExpertItem | null>(null);
  const [activating, setActivating] = useState(false);

  const loadExperts = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getAdminExperts({
        search: search.trim() || undefined,
        include_deleted: includeDeleted,
      });
      setExperts(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load experts",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [search, includeDeleted, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadExperts();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadExperts]);

  function openCreate() {
    setEditing(null);
    setName("");
    setEmail("");
    setMobileNo("");
    setIsAvailable(true);
    setModalOpen(true);
  }

  function openEdit(item: ExpertItem) {
    setEditing(item);
    setName(item.name);
    setEmail(item.email);
    setMobileNo(item.mobile_no);
    setIsAvailable(item.is_available);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateAdminExpert(editing.expert_id, {
          name: name.trim(),
          email: email.trim(),
          mobile_no: mobileNo.trim(),
          is_available: isAvailable,
        });
        toast({ title: "Specialist updated", variant: "success" });
      } else {
        await createAdminExpert({
          name: name.trim(),
          email: email.trim(),
          mobile_no: mobileNo.trim(),
          is_available: isAvailable,
        });
        toast({ title: "Specialist added", variant: "success" });
      }
      setModalOpen(false);
      await loadExperts();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Check expert details.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminExpert(deleteTarget.expert_id);
      toast({ title: "Specialist removed", variant: "success" });
      setDeleteTarget(null);
      await loadExperts();
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  async function handleActivateConfirm() {
    if (!activateTarget) return;
    setActivating(true);
    try {
      await activateAdminExpert(activateTarget.expert_id);
      toast({ title: "Specialist activated", variant: "success" });
      setActivateTarget(null);
      await loadExperts();
    } catch (err) {
      toast({
        title: "Activation failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setActivating(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Verification Specialists"
      pageSubtitle="Onboard domain appraisers who authenticate seller lots via secure email links."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search specialist name or email..."
                className="w-60 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              <label className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                <input
                  type="checkbox"
                  checked={includeDeleted}
                  onChange={(e) => setIncludeDeleted(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                Include archived
              </label>
            </div>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Expert
            </Button>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : experts.length === 0 ? (
            <Card className="p-10 text-center">
              <Award className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No specialists found
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Specialist</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Mobile</th>
                      <th className="px-4 py-3 font-semibold">Availability</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {experts.map((ex) => (
                      <tr key={ex.expert_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3 font-semibold text-[var(--color-text)]">
                          {ex.name}
                          {ex.deleted_at && (
                            <span className="ml-2 text-[10px] text-[var(--color-error)]">
                              (Archived)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {ex.email}
                        </td>
                        <td className="px-4 py-3 font-mono text-[var(--color-text-secondary)]">
                          {ex.mobile_no}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={ex.is_available ? "ACTIVE" : "SUSPENDED"}
                            label={ex.is_available ? "Available" : "Unavailable"}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {ex.deleted_at ? (
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setActivateTarget(ex)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Activate
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openEdit(ex)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => setDeleteTarget(ex)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Archive
                              </Button>
                            </div>
                          )}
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
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Verification Specialist" : "Add Verification Specialist"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Mobile Number *
            </label>
            <input
              type="text"
              required
              value={mobileNo}
              onChange={(e) => setMobileNo(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            Available for new seller verification assignments
          </label>
          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Update Expert" : "Create Expert"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Archive verification specialist?"
        description={
          <span>
            <strong>{deleteTarget?.name}</strong> will be soft-deleted and hidden from
            sellers requesting new verifications.
          </span>
        }
        confirmLabel="Archive"
        variant="danger"
        loading={deleting}
      />

      <ConfirmDialog
        open={Boolean(activateTarget)}
        onClose={() => setActivateTarget(null)}
        onConfirm={handleActivateConfirm}
        title="Activate verification specialist?"
        description={
          <span>
            <strong>{activateTarget?.name}</strong> will be restored and marked available
            for new seller verification requests.
          </span>
        }
        confirmLabel="Activate"
        variant="primary"
        loading={activating}
      />
    </DashboardShell>
  );
}
