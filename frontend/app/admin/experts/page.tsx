"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, Edit3, Plus, Trash2 } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  ExpertItem,
  createAdminExpert,
  deleteAdminExpert,
  getAdminExperts,
  updateAdminExpert,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminExpertsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [experts, setExperts] = useState<ExpertItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExpertItem | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<ExpertItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadExperts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminExperts();
      setExperts(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load experts",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadExperts();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadExperts, user]);

  function openAdd() {
    setEditing(null);
    setName("");
    setEmail("");
    setMobileNo("");
    setIsAvailable(true);
    setFormOpen(true);
  }

  function openEdit(exp: ExpertItem) {
    setEditing(exp);
    setName(exp.name);
    setEmail(exp.email);
    setMobileNo(exp.mobile_no);
    setIsAvailable(exp.is_available);
    setFormOpen(true);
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
        toast({ title: "Expert updated", variant: "success" });
      } else {
        await createAdminExpert({
          name: name.trim(),
          email: email.trim(),
          mobile_no: mobileNo.trim(),
          is_available: isAvailable,
        });
        toast({ title: "Expert added", variant: "success" });
      }
      setFormOpen(false);
      await loadExperts();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteAdminExpert(deleting.expert_id);
      toast({ title: "Expert deactivated", variant: "success" });
      setDeleting(null);
      await loadExperts();
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Third-Party Experts"
      pageSubtitle="Add independent specialists and toggle availability for seller product verification."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--color-text-secondary)]">
              {experts.length} specialist(s)
            </p>
            <Button type="button" variant="primary" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add Expert
            </Button>
          </div>

          <Card className="overflow-hidden">
            {experts.length === 0 ? (
              <div className="p-8 text-center">
                <Award className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
                <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                  No experts configured yet.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Name</th>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Mobile</th>
                      <th className="px-5 py-3">Availability</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {experts.map((exp) => (
                      <tr key={exp.expert_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5 font-medium">{exp.name}</td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {exp.email}
                        </td>
                        <td className="px-5 py-3.5 text-xs">{exp.mobile_no}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge
                            status={exp.is_available ? "ACTIVE" : "SUSPENDED"}
                            label={exp.is_available ? "Available" : "Unavailable"}
                          />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => openEdit(exp)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              onClick={() => setDeleting(exp)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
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
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Update Expert" : "Add Specialist Expert"}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Mobile Number *</label>
            <input
              type="text"
              required
              value={mobileNo}
              onChange={(e) => setMobileNo(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
            />
            Available for new product verification requests
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteBusy}
        title="Deactivate Expert"
        description={`Deactivate ${deleting?.name}? They will no longer receive new product verification requests.`}
        confirmLabel="Deactivate"
        variant="danger"
      />
    </DashboardShell>
  );
}
