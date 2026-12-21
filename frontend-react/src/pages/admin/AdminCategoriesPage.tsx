import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FolderTree, Pencil, Plus, Trash2, UserCog } from "lucide-react";
import {
  ApiError,
  CategoryItem,
  createAdminCategory,
  deleteAdminCategory,
  getPublicCategories,
  updateAdminCategory,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import DashboardShell from "@/components/layout/DashboardShell";
import ProfileFormCard from "@/components/account/ProfileFormCard";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminCategoriesPage() {
  const { user, setUser, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab =
    searchParams.get("tab") === "profile" ? "profile" : "categories";

  function setTab(next: "categories" | "profile") {
    if (next === "categories") {
      setSearchParams({});
    } else {
      setSearchParams({ tab: next });
    }
  }

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [commissionPct, setCommissionPct] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getPublicCategories(search.trim() || undefined);
      setCategories(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load categories",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [search, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadCategories]);

  function openCreate() {
    setEditing(null);
    setCategoryName("");
    setCommissionPct("");
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(c: CategoryItem) {
    setEditing(c);
    setCategoryName(c.category_name);
    setCommissionPct(
      c.commission_percentage !== null && c.commission_percentage !== undefined
        ? String(c.commission_percentage)
        : ""
    );
    setIsActive(c.is_active);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        category_name: categoryName.trim(),
        commission_percentage: commissionPct.trim() ? Number(commissionPct) : null,
        is_active: isActive,
      };
      if (editing) {
        await updateAdminCategory(editing.category_id, payload);
        toast({ title: "Category updated", variant: "success" });
      } else {
        await createAdminCategory(payload);
        toast({ title: "Category created", variant: "success" });
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Check inputs.",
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
      await deleteAdminCategory(deleteTarget.category_id);
      toast({ title: "Category deactivated/removed", variant: "success" });
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      toast({
        title: "Could not remove category",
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
      pageTitle="Categories & Profile"
      pageSubtitle="Organize lot taxonomy, commission overrides, and your administrator profile."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
            <Button
              variant={activeTab === "categories" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("categories")}
            >
              <FolderTree className="h-3.5 w-3.5" />
              Categories
            </Button>
            <Button
              variant={activeTab === "profile" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("profile")}
            >
              <UserCog className="h-3.5 w-3.5" />
              Account Profile
            </Button>
          </div>

          {activeTab === "profile" ? (
            <div className="max-w-2xl">
              <ProfileFormCard user={user} onUserUpdated={setUser} />
            </div>
          ) : (
            <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category name..."
              className="w-60 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Category
            </Button>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : categories.length === 0 ? (
            <Card className="p-10 text-center">
              <FolderTree className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No categories configured
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">Commission Override</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {categories.map((c) => (
                      <tr key={c.category_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3 font-semibold text-[var(--color-text)]">
                          {c.category_name}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[var(--color-text-secondary)]">
                          {c.commission_percentage
                            ? `${c.commission_percentage}%`
                            : "Platform Default"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={c.is_active ? "ACTIVE" : "SUSPENDED"}
                            label={c.is_active ? "Active" : "Inactive"}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openEdit(c)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setDeleteTarget(c)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </Button>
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
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "New Category"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Commission Override (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={commissionPct}
              onChange={(e) => setCommissionPct(e.target.value)}
              placeholder="Leave empty to inherit platform default"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            Category active for new product listings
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
              {editing ? "Save Category" : "Create Category"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Remove category?"
        description={
          <span>
            Category <strong>{deleteTarget?.category_name}</strong> will be deleted or
            deactivated if products reference it.
          </span>
        }
        confirmLabel="Remove"
        variant="danger"
        loading={deleting}
      />
    </DashboardShell>
  );
}
