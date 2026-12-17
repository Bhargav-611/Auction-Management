"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Handshake,
  MessageSquare,
  Send,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import DocumentUploadPanel from "@/components/DocumentUploadPanel";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  DisputeItem,
  getDisputeById,
  resolveDispute,
  sendDisputeMessage,
  submitDisputeProposal,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

function DisputeDetailContent() {
  const params = useParams<{ id: string }>();
  const disputeId = params?.id;
  const { user, loading: authLoading, handleLogout } = useAuthGuard();
  const { toast } = useToast();

  const [dispute, setDispute] = useState<DisputeItem | null>(null);
  const [loading, setLoading] = useState(true);

  const [messageText, setMessageText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalDetails, setProposalDetails] = useState("");
  const [sendingProposal, setSendingProposal] = useState(false);

  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolving, setResolving] = useState(false);

  const loadDispute = useCallback(async () => {
    if (!disputeId) return;
    setLoading(true);
    try {
      const res = await getDisputeById(disputeId);
      setDispute(res.data || null);
    } catch (err) {
      toast({
        title: "Failed to load dispute",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [disputeId, toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadDispute();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadDispute, user]);

  const isClosed = Boolean(
    dispute && ["RESOLVED", "REJECTED"].includes(dispute.status)
  );
  const isRaiser = Boolean(
    user && dispute && String(user.user_id) === String(dispute.user_raised_by)
  );
  const isParticipantParty = Boolean(
    user &&
      dispute &&
      (String(user.user_id) === String(dispute.user_raised_by) ||
        String(user.user_id) === String(dispute.respondent_user_id))
  );

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!dispute || !messageText.trim()) return;
    setSendingMsg(true);
    try {
      await sendDisputeMessage(dispute.dispute_id, messageText.trim());
      setMessageText("");
      await loadDispute();
    } catch (err) {
      toast({
        title: "Message failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSendingMsg(false);
    }
  }

  async function handleSendProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!dispute) return;
    setSendingProposal(true);
    try {
      await submitDisputeProposal(dispute.dispute_id, {
        proposed_resolution: proposalTitle.trim(),
        details: proposalDetails.trim(),
      });
      setProposalTitle("");
      setProposalDetails("");
      toast({ title: "Proposal posted", variant: "success" });
      await loadDispute();
    } catch (err) {
      toast({
        title: "Proposal failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSendingProposal(false);
    }
  }

  async function handleResolveConfirm() {
    if (!dispute) return;
    setResolving(true);
    try {
      await resolveDispute(dispute.dispute_id, resolutionNote.trim() || undefined);
      toast({ title: "Dispute marked as resolved", variant: "success" });
      setResolveOpen(false);
      await loadDispute();
    } catch (err) {
      toast({
        title: "Unable to resolve dispute",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setResolving(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle={dispute ? `Dispute #${dispute.dispute_id}` : "Dispute Case"}
      pageSubtitle={dispute?.subject}
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : !dispute ? (
        <Card className="p-6 text-sm text-[var(--color-text-secondary)]">
          Dispute not found.
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={user?.role === "ADMIN" ? "/admin/disputes" : "/disputes"}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Disputes
            </Link>

            {isRaiser && !isClosed && (
              <Button
                type="button"
                variant="primary"
                onClick={() => setResolveOpen(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Dispute Resolved
              </Button>
            )}
          </div>

          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                  {dispute.subject}
                </h2>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  Raised by @{dispute.raiser_username} against @{dispute.respondent_username} ·{" "}
                  {formatDateTime(dispute.created_at)}
                </p>
              </div>
              <StatusBadge status={dispute.status} />
            </div>

            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text)]">
              {dispute.description}
            </p>

            {dispute.admin_remarks && (
              <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs">
                <strong>Admin Remarks:</strong> {dispute.admin_remarks}
              </div>
            )}
            {dispute.resolution_note && (
              <div className="mt-3 rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-3 text-xs text-[var(--color-success)]">
                <strong>Resolution Note:</strong> {dispute.resolution_note}
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Messages & Proposals */}
            <Card className="p-5 lg:col-span-7">
              <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                <MessageSquare className="h-4 w-4 text-[var(--color-accent)]" />
                Case Communication ({(dispute.messages || []).length})
              </h3>

              <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {(dispute.messages || []).length === 0 ? (
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    No messages posted yet.
                  </p>
                ) : (
                  dispute.messages?.map((m) => (
                    <div
                      key={m.message_id}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--color-primary)]">
                          @{m.sender_username || "Member"}{" "}
                          {m.sender_role === "ADMIN" ? "(Admin)" : ""}
                        </span>
                        <span className="text-[11px] text-[var(--color-text-secondary)]">
                          {formatDateTime(m.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-[var(--color-text)]">
                        {m.message}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {isParticipantParty && !isClosed && (
                <form onSubmit={handleSendMessage} className="mt-4 flex gap-2 border-t border-[var(--color-border)] pt-4">
                  <input
                    type="text"
                    required
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Write a message..."
                    className={INPUT_CLASS}
                  />
                  <Button type="submit" variant="primary" loading={sendingMsg}>
                    <Send className="h-4 w-4" />
                    Send
                  </Button>
                </form>
              )}
            </Card>

            {/* Resolution Proposal */}
            <div className="space-y-5 lg:col-span-5">
              {isParticipantParty && !isClosed && (
                <Card className="p-5">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <Handshake className="h-4 w-4 text-[var(--color-accent)]" />
                    Propose a Resolution
                  </h3>
                  <form onSubmit={handleSendProposal} className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        Proposed Outcome *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={120}
                        value={proposalTitle}
                        onChange={(e) => setProposalTitle(e.target.value)}
                        placeholder="e.g. Partial refund or replacement"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        Proposal Details *
                      </label>
                      <textarea
                        rows={3}
                        required
                        minLength={3}
                        value={proposalDetails}
                        onChange={(e) => setProposalDetails(e.target.value)}
                        className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="sm" loading={sendingProposal}>
                      Post Proposal
                    </Button>
                  </form>
                </Card>
              )}
            </div>
          </div>

          <DocumentUploadPanel
            category="DISPUTE"
            entityName="DISPUTE"
            entityId={dispute.dispute_id}
            readOnly={!isParticipantParty || isClosed}
            title="Evidence & Counter-Evidence Documents"
          />
        </div>
      )}

      <ConfirmDialog
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        onConfirm={handleResolveConfirm}
        loading={resolving}
        title="Mark Dispute Resolved"
        description={
          <div className="space-y-3">
            <p>
              Only the party who raised the dispute can voluntarily close it. Confirm once both sides agree on the outcome.
            </p>
            <input
              type="text"
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Optional resolution summary..."
              className={INPUT_CLASS}
            />
          </div>
        }
        confirmLabel="Confirm Resolved"
      />
    </DashboardShell>
  );
}

export default function DisputeDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <DashboardSkeleton />
        </div>
      }
    >
      <DisputeDetailContent />
    </Suspense>
  );
}
