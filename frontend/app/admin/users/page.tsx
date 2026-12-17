"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, Search } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AddressItem,
  ApiError,
  AuthUser,
  KycRecord,
  getAdminUserById,
  listAdminUsers,
  updateAdminUserStatus,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminUsersPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [kycFilter, setKycFilter] = useState("");

  const [selected, setSelected] = useState<{
    user: AuthUser;
    addresses: AddressItem[];
    kyc: KycRecord | null;
  } | null>(null);
  const [statusChange, setStatusChange] = useState<{
    target: AuthUser;
    nextStatus: "ACTIVE" | "SUSPENDED" | "BLOCKED";
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listAdminUsers({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        kyc_status: kycFilter || undefined,
        limit: 50,
      });
      setUsers(res.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load users",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [kycFilter, search, statusFilter, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadUsers, user]);

  async function openDetail(id: string | number) {
    try {
      const res = await getAdminUserById(id);
      if (res.data) setSelected(res.data);
    } catch (err) {
      toast({
        title: "Failed to load user details",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    }
  }

  async function handleConfirmStatus() {
    if (!statusChange) return;
    setUpdatingStatus(true);
    try {
      await updateAdminUserStatus(statusChange.target.user_id, statusChange.nextStatus);
      toast({
        title: `User status updated to ${statusChange.nextStatus}`,
        variant: "success",
      });
      setStatusChange(null);
      setSelected(null);
      await loadUsers();
    } catch (err) {
      toast({
        title: "Status update failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="User Management"
      pageSubtitle="Inspect registered buyers and sellers, KYC state, and account status."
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
                placeholder="Search name, username, email..."
                className={`${INPUT_CLASS} w-64 pl-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${INPUT_CLASS} w-44`}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="BLOCKED">Blocked</option>
            </select>
            <select
              value={kycFilter}
              onChange={(e) => setKycFilter(e.target.value)}
              className={`${INPUT_CLASS} w-48`}
            >
              <option value="">All KYC</option>
              <option value="NOT_SUBMITTED">Not Submitted</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">KYC</th>
                    <th className="px-5 py-3">Joined</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {users.map((u) => (
                    <tr key={u.user_id} className="hover:bg-[var(--color-bg)]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[var(--color-text)]">
                          {u.legal_first_name} {u.legal_last_name || ""} (@{u.username})
                        </p>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {u.email} · {u.mobile_no}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium">{u.role}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={u.kyc_status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                        {formatDateTime(u.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openDetail(u.user_id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Manage
                        </Button>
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
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `@${selected.user.username}` : "User Details"}
        subtitle={selected?.user.email}
        size="md"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
              <p>
                <strong>Name:</strong> {selected.user.legal_first_name}{" "}
                {selected.user.legal_last_name || ""}
              </p>
              <p>
                <strong>Mobile:</strong> {selected.user.mobile_no}
              </p>
              <p>
                <strong>Account:</strong> <StatusBadge status={selected.user.status} />
              </p>
              <p>
                <strong>KYC:</strong> <StatusBadge status={selected.user.kyc_status} />
              </p>
            </div>

            <div>
              <p className="mb-1.5 font-semibold text-[var(--color-text)]">
                Saved Addresses ({selected.addresses.length})
              </p>
              {selected.addresses.map((a) => (
                <p key={a.address_id} className="text-[var(--color-text-secondary)]">
                  • {a.address_line}, {a.city}, {a.state} ({a.pincode})
                </p>
              ))}
            </div>

            {String(selected.user.user_id) !== String(user?.user_id) && (
              <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
                {selected.user.status !== "ACTIVE" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      setStatusChange({ target: selected.user, nextStatus: "ACTIVE" })
                    }
                  >
                    Activate
                  </Button>
                )}
                {selected.user.status !== "SUSPENDED" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setStatusChange({ target: selected.user, nextStatus: "SUSPENDED" })
                    }
                  >
                    Suspend
                  </Button>
                )}
                {selected.user.status !== "BLOCKED" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      setStatusChange({ target: selected.user, nextStatus: "BLOCKED" })
                    }
                  >
                    Block
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusChange)}
        onClose={() => setStatusChange(null)}
        onConfirm={handleConfirmStatus}
        loading={updatingStatus}
        title="Confirm Account Status Change"
        description={`Change @${statusChange?.target.username}'s account status to ${statusChange?.nextStatus}?`}
        confirmLabel={`Set ${statusChange?.nextStatus}`}
        variant={statusChange?.nextStatus === "ACTIVE" ? "primary" : "danger"}
      />
    </DashboardShell>
  );
}
