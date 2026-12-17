"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Plus, Save, Trash2 } from "lucide-react";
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
  CategoryItem,
  createAdminCategory,
  deleteAdminCategory,
  getAdminCommissionConfig,
  updateAdminCategory,
  updateAdminCommissionConfig,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminCategoriesPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [defaultCommission, setDefaultCommission] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingDefault, setSavingDefault] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [catName, setCatName] = useState("");
  const [catCommission, setCatCommission] = useState("");
  const [catActive, setCatActive] = useState(true);
  const [savingCat, setSavingCat] = useState(false);

  const [deleting, setDeleting] = useState<CategoryItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminCommissionConfig();
      if (res.data) {
        setCategories(res.data.categories || []);
        setDefaultCommission(String(res.data.default_commission_percentage ?? ""));
      }
    } catch (err) {
      toast({
        title: "Failed to load categories",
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
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData, user]);

  async function handleSaveDefaultCommission(e: React.FormEvent) {
    e.preventDefault();
    setSavingDefault(true);
    try {
      await updateAdminCommissionConfig({
        default_commission_percentage: Number(defaultCommission),
      });
      toast({ title: "Default platform commission updated", variant: "success" });
      await loadData();
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSavingDefault(false);
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCat(true);
    try {
      const pct = catCommission.trim() === "" ? null : Number(catCommission);
      if (editing) {
        await updateAdminCategory(editing.category_id, {
          category_name: catName.trim(),
          commission_percentage: pct,
          is_active: catActive,
        });
        toast({ title: "Category updated", variant: "success" });
      } else {
        await createAdminCategory({
          category_name: catName.trim(),
          commission_percentage: pct,
          is_active: catActive,
        });
        toast({ title: "Category created", variant: "success" });
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteAdminCategory(deleting.category_id);
      toast({ title: "Category deleted", variant: "success" });
      setDeleting(null);
      await loadData();
    } catch (err) {
      toast({
        title: "Delete failed",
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
      pageTitle="Categories & Commission"
      pageSubtitle="Configure specialist auction departments and category-level commission rates."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <Card className="p-5">
            <form
              onSubmit={handleSaveDefaultCommission}
              className="flex flex-wrap items-end justify-between gap-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-text)]">
                  Platform Default Commission (%)
                </h2>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Applied to any category without a custom override.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  required
                  value={defaultCommission}
                  onChange={(e) => setDefaultCommission(e.target.value)}
                  className={`${INPUT_CLASS} w-32 tabular-nums`}
                />
                <Button type="submit" variant="primary" size="sm" loading={savingDefault}>
                  <Save className="h-3.5 w-3.5" />
                  Save Default
                </Button>
              </div>
            </form>
          </Card>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setEditing(null);
                setCatName("");
                setCatCommission("");
                setCatActive(true);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Category
            </Button>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Commission Rate</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {categories.map((cat) => (
                    <tr key={cat.category_id} className="hover:bg-[var(--color-bg)]">
                      <td className="px-5 py-3.5 font-medium">{cat.category_name}</td>
                      <td className="px-5 py-3.5 tabular-nums text-xs text-[var(--color-text-secondary)]">
                        {cat.commission_percentage !== null
                          ? `${cat.commission_percentage}%`
                          : `Default (${defaultCommission}%)`}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          status={cat.is_active ? "ACTIVE" : "SUSPENDED"}
                          label={cat.is_active ? "Active" : "Inactive"}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditing(cat);
                              setCatName(cat.category_name);
                              setCatCommission(cat.commission_percentage ?? "");
                              setCatActive(cat.is_active);
                              setFormOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => setDeleting(cat)}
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
          </Card>
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Category" : "Create Category"}
        size="sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Category Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Custom Commission % (Leave blank for default)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={catCommission}
              onChange={(e) => setCatCommission(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={catActive}
              onChange={(e) => setCatActive(e.target.checked)}
            />
            Active category
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingCat}>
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
        title="Delete Category"
        description={`Delete "${deleting?.category_name}"?`}
        confirmLabel="Delete"
        variant="danger"
      />
    </DashboardShell>
  );
}
