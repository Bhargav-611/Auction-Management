"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Gavel, Search } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  DisputeItem,
  adminInterveneDispute,
  getAdminDisputes,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminDisputesPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [intervening, setIntervening] = useState<DisputeItem | null>(null);
  const [nextStatus, setNextStatus] = useState<
    "IN_REVIEW" | "EVIDENCE_REQUIRED" | "RESOLVED" | "REJECTED"
  >("IN_REVIEW");
  const [remarks, setRemarks] = useState("");
  const [refundBuyer, setRefundBuyer] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminDisputes({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        limit: 50,
      });
      setDisputes(res.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load disputes",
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
      void loadDisputes();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadDisputes, user]);

  async function handleInterveneSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!intervening) return;
    setBusy(true);
    try {
      await adminInterveneDispute(intervening.dispute_id, {
        status: nextStatus,
        remarks: remarks.trim(),
        refund_buyer: refundBuyer,
      });
      toast({ title: "Admin intervention recorded", variant: "success" });
      setIntervening(null);
      setRemarks("");
      setRefundBuyer(false);
      await loadDisputes();
    } catch (err) {
      toast({
        title: "Intervention failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Disputes Oversight"
      pageSubtitle="Monitor buyer-seller disputes and intervene in exceptional cases."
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
                placeholder="Search subject..."
                className={`${INPUT_CLASS} w-64 pl-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${INPUT_CLASS} w-48`}
            >
              <option value="">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="EVIDENCE_REQUIRED">Evidence Required</option>
              <option value="RESOLVED">Resolved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                    <th className="px-5 py-3">Case</th>
                    <th className="px-5 py-3">Subject</th>
                    <th className="px-5 py-3">Parties</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Updated</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {disputes.map((d) => (
                    <tr key={d.dispute_id} className="hover:bg-[var(--color-bg)]">
                      <td className="px-5 py-3.5 font-mono text-xs">#{d.dispute_id}</td>
                      <td className="px-5 py-3.5 font-medium">{d.subject}</td>
                      <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                        @{d.raiser_username} vs @{d.respondent_username}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                        {formatDateTime(d.updated_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <Link
                            href={`/disputes/${d.dispute_id}`}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs font-medium text-[var(--color-primary)]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Thread
                          </Link>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => setIntervening(d)}
                          >
                            <Gavel className="h-3.5 w-3.5" />
                            Intervene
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
        open={Boolean(intervening)}
        onClose={() => setIntervening(null)}
        title={`Admin Intervention — Dispute #${intervening?.dispute_id}`}
        subtitle={intervening?.subject}
        size="sm"
      >
        <form onSubmit={handleInterveneSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Decision Status *</label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as typeof nextStatus)}
              className={INPUT_CLASS}
            >
              <option value="IN_REVIEW">In Review</option>
              <option value="EVIDENCE_REQUIRED">Evidence Required</option>
              <option value="RESOLVED">Resolved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Admin Remarks *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          {nextStatus === "RESOLVED" && intervening?.order_id && (
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-error)]">
              <input
                type="checkbox"
                checked={refundBuyer}
                onChange={(e) => setRefundBuyer(e.target.checked)}
              />
              Issue refund to buyer on resolution
            </label>
          )}
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setIntervening(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busy}>
              Record Ruling
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
