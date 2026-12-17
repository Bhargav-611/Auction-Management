"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Plus, Scale } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { ApiError, DisputeItem, createDispute, getMyDisputes } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

function DisputesContent() {
  const searchParams = useSearchParams();
  const presetOrderId = searchParams.get("order_id") || "";
  const presetAuctionId = searchParams.get("auction_id") || "";

  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(Boolean(presetOrderId || presetAuctionId));
  const [refType, setRefType] = useState<"order" | "auction" | "transaction">(
    presetAuctionId ? "auction" : "order"
  );
  const [refId, setRefId] = useState(presetOrderId || presetAuctionId || "");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyDisputes();
      setDisputes(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load disputes",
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
      void loadDisputes();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadDisputes, user]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const numericRef = Number(refId);
      const res = await createDispute({
        ...(refType === "order" ? { order_id: numericRef } : {}),
        ...(refType === "auction" ? { auction_id: numericRef } : {}),
        ...(refType === "transaction" ? { transaction_id: numericRef } : {}),
        subject: subject.trim(),
        description: description.trim(),
      });
      toast({ title: "Dispute raised", variant: "success" });
      setCreateOpen(false);
      setSubject("");
      setDescription("");
      if (res.data) {
        await loadDisputes();
      }
    } catch (err) {
      toast({
        title: "Could not raise dispute",
        description: err instanceof ApiError ? err.message : "Validation error.",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Disputes & Resolution"
      pageSubtitle="Raise disputes, submit evidence, exchange resolution proposals, and close resolved cases."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--color-text-secondary)]">
              {disputes.length} dispute record(s)
            </p>
            <Button type="button" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Raise Dispute
            </Button>
          </div>

          {disputes.length === 0 ? (
            <Card className="p-8 text-center">
              <Scale className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                No disputes on your account.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Case</th>
                      <th className="px-5 py-3">Subject</th>
                      <th className="px-5 py-3">Parties</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Updated</th>
                      <th className="px-5 py-3 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {disputes.map((d) => (
                      <tr key={d.dispute_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5 font-mono text-xs">
                          #{d.dispute_id}
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {d.order_id
                              ? `Order #${d.order_id}`
                              : d.auction_id
                                ? `Auction #${d.auction_id}`
                                : `Txn #${d.transaction_id}`}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-[var(--color-text)]">
                          {d.subject}
                        </td>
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
                          <Link
                            href={`/disputes/${d.dispute_id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:text-[var(--color-accent)]"
                          >
                            Thread
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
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
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Raise a Dispute"
        subtitle="Provide the reference entity, short subject, and detailed issue description."
        size="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Reference Type</label>
              <select
                value={refType}
                onChange={(e) =>
                  setRefType(e.target.value as "order" | "auction" | "transaction")
                }
                className={INPUT_CLASS}
              >
                <option value="order">Order ID</option>
                <option value="auction">Auction ID</option>
                <option value="transaction">Transaction ID</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reference ID *</label>
              <input
                type="number"
                required
                min="1"
                value={refId}
                onChange={(e) => setRefId(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Subject (3–48 chars) *
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={48}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Damaged item received"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Issue Description &amp; Requested Resolution *
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the discrepancy and the resolution you are requesting..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Submit Dispute
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}

export default function DisputesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <DashboardSkeleton />
        </div>
      }
    >
      <DisputesContent />
    </Suspense>
  );
}
