import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ExternalLink, Plus, Scale } from "lucide-react";
import { ApiError, DisputeItem, createDispute, getMyDisputes } from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export default function DisputesPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const prefillOrderId = searchParams.get("order_id") || "";

  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const [createOpen, setCreateOpen] = useState(Boolean(prefillOrderId));
  const [orderId, setOrderId] = useState(prefillOrderId);
  const [auctionId, setAuctionId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadDisputes = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getMyDisputes();
      setDisputes(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load disputes",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadDisputes();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadDisputes]);

  async function handleCreateDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!orderId.trim() && !auctionId.trim()) {
      toast({
        title: "Reference required",
        description: "Provide either an Order ID or an Auction ID.",
        variant: "warning",
      });
      return;
    }
    setSubmitting(true);
    try {
      await createDispute({
        order_id: orderId.trim() ? Number(orderId) : null,
        auction_id: auctionId.trim() ? Number(auctionId) : null,
        subject: subject.trim().slice(0, 48),
        description: description.trim(),
      });
      toast({ title: "Dispute opened", variant: "success" });
      setCreateOpen(false);
      setSubject("");
      setDescription("");
      await loadDisputes();
    } catch (err) {
      toast({
        title: "Could not create dispute",
        description: err instanceof ApiError ? err.message : "Check IDs and inputs.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Disputes"
      pageSubtitle="Raise resolution cases, exchange messages and upload supporting evidence."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--color-text-secondary)]">
              {disputes.length} active or historical case(s)
            </p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Raise Dispute
            </Button>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : disputes.length === 0 ? (
            <Card className="p-10 text-center">
              <Scale className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No disputes raised
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                If an order or payment issue arises, you can open a case here.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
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
                        <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                          {d.subject}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {d.raiser_username} vs {d.respondent_username}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={d.status} />
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {formatDateTime(d.updated_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/disputes/${d.dispute_id}`}
                            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                          >
                            Open Case <ExternalLink className="h-3 w-3" />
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
        subtitle="Provide an Order ID or Auction ID along with a concise summary."
      >
        <form onSubmit={handleCreateDispute} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Order ID
              </label>
              <input
                type="number"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="e.g. 12"
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Auction ID (optional)
              </label>
              <input
                type="number"
                value={auctionId}
                onChange={(e) => setAuctionId(e.target.value)}
                placeholder="e.g. 5"
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Subject (max 48 chars) *
            </label>
            <input
              type="text"
              required
              maxLength={48}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Item condition mismatch"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
              Detailed Explanation *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Dispute
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
