import { useCallback, useEffect, useState } from "react";
import { Eye, Users } from "lucide-react";
import {
  AddressItem,
  ApiError,
  AuthUser,
  KycRecord,
  getAdminUserById,
  listAdminUsers,
  updateAdminUserStatus,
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

export default function AdminUsersPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [total, setTotal] = useState(0);
  const [fetching, setFetching] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [kycFilter, setKycFilter] = useState("");

  const [detail, setDetail] = useState<{
    user: AuthUser;
    addresses: AddressItem[];
    kyc: KycRecord | null;
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [statusTarget, setStatusTarget] = useState<{
    user: AuthUser;
    nextStatus: "ACTIVE" | "SUSPENDED" | "BLOCKED";
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadUsers = useCallback(async () => {
    setFetching(true);
    try {
      const res = await listAdminUsers({
        status: statusFilter || undefined,
        kyc_status: kycFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setUsers(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch (err) {
      toast({
        title: "Failed to load users",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [statusFilter, kycFilter, search, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadUsers]);

  async function openDetail(userId: string | number) {
    setLoadingDetail(true);
    try {
      const res = await getAdminUserById(userId);
      if (res.data) setDetail(res.data);
    } catch (err) {
      toast({
        title: "Could not load user dossier",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleConfirmStatus() {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    try {
      await updateAdminUserStatus(statusTarget.user.user_id, statusTarget.nextStatus);
      toast({
        title: `User marked ${statusTarget.nextStatus}`,
        variant: "success",
      });
      setStatusTarget(null);
      setDetail(null);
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
      pageSubtitle="Inspect registered accounts, KYC status and account access controls."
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
                placeholder="Search username, name or email..."
                className="w-60 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter account status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="BLOCKED">Blocked</option>
              </select>
              <select
                value={kycFilter}
                onChange={(e) => setKycFilter(e.target.value)}
                aria-label="Filter KYC status"
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              >
                <option value="">All KYC</option>
                <option value="NOT_SUBMITTED">Not Submitted</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {total} account(s)
            </p>
          </div>

          {fetching ? (
            <Skeleton className="h-48 w-full" />
          ) : users.length === 0 ? (
            <Card className="p-10 text-center">
              <Users className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No users matched your filters
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Contact</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">KYC</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {users.map((u) => (
                      <tr key={u.user_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-text)]">
                            {u.legal_first_name} {u.legal_last_name || ""}{" "}
                            <span className="font-normal text-[var(--color-text-secondary)]">
                              (@{u.username})
                            </span>
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            ID #{u.user_id} • Joined {formatDateTime(u.created_at)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          <p>{u.email}</p>
                          <p className="text-[11px]">{u.mobile_no}</p>
                        </td>
                        <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                          {u.role}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.kyc_status} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={loadingDetail}
                            onClick={() => openDetail(u.user_id)}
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
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `User #${detail.user.user_id} — @${detail.user.username}` : "User"}
        subtitle={detail?.user.email}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:grid-cols-3">
              <div>
                <p className="text-[var(--color-text-secondary)]">Legal Name</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text)]">
                  {detail.user.legal_first_name} {detail.user.legal_last_name || ""}
                </p>
              </div>
              <div>
                <p className="text-[var(--color-text-secondary)]">Mobile</p>
                <p className="mt-0.5 font-medium text-[var(--color-text)]">
                  {detail.user.mobile_no}
                </p>
              </div>
              <div>
                <p className="text-[var(--color-text-secondary)]">Account / KYC</p>
                <div className="mt-1 flex gap-1.5">
                  <StatusBadge status={detail.user.status} />
                  <StatusBadge status={detail.user.kyc_status} />
                </div>
              </div>
            </div>

            <div>
              <p className="mb-1.5 font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Saved Addresses ({detail.addresses.length})
              </p>
              {detail.addresses.length === 0 ? (
                <p className="text-[var(--color-text-secondary)]">None saved.</p>
              ) : (
                <ul className="space-y-1.5">
                  {detail.addresses.map((a) => (
                    <li
                      key={a.address_id}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2 text-[var(--color-text)]"
                    >
                      {a.address_line}, {a.city}, {a.state}, {a.country} — {a.pincode}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {detail.user.role !== "ADMIN" && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                {detail.user.status !== "ACTIVE" && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      setStatusTarget({ user: detail.user, nextStatus: "ACTIVE" })
                    }
                  >
                    Activate Account
                  </Button>
                )}
                {detail.user.status !== "SUSPENDED" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setStatusTarget({ user: detail.user, nextStatus: "SUSPENDED" })
                    }
                  >
                    Suspend
                  </Button>
                )}
                {detail.user.status !== "BLOCKED" && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() =>
                      setStatusTarget({ user: detail.user, nextStatus: "BLOCKED" })
                    }
                  >
                    Block Account
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        title={`Set @${statusTarget?.user.username} to ${statusTarget?.nextStatus}?`}
        description="This immediately updates account permissions across login, bidding, and selling."
        confirmLabel={`Mark ${statusTarget?.nextStatus || ""}`}
        variant={statusTarget?.nextStatus === "ACTIVE" ? "primary" : "danger"}
        loading={updatingStatus}
      />
    </DashboardShell>
  );
}
