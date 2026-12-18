import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Handshake, Send } from "lucide-react";
import {
  ApiError,
  DisputeItem,
  getDisputeById,
  resolveDispute,
  sendDisputeMessage,
  submitDisputeProposal,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DocumentUploadPanel from "@/components/documents/DocumentUploadPanel";
import { useToast } from "@/components/ui/ToastProvider";

export default function DisputeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [dispute, setDispute] = useState<DisputeItem | null>(null);
  const [fetching, setFetching] = useState(true);

  const [messageText, setMessageText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const [proposedResolution, setProposedResolution] = useState("");
  const [proposalDetails, setProposalDetails] = useState("");
  const [sendingProposal, setSendingProposal] = useState(false);

  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolving, setResolving] = useState(false);

  const loadDispute = useCallback(async () => {
    if (!id) return;
    setFetching(true);
    try {
      const res = await getDisputeById(id);
      if (res.data) setDispute(res.data);
    } catch (err) {
      toast({
        title: "Failed to load case",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [id, toast]);

  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void loadDispute();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, loadDispute]);

  const isClosed =
    dispute?.status === "RESOLVED" || dispute?.status === "REJECTED";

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
        proposed_resolution: proposedResolution.trim(),
        details: proposalDetails.trim(),
      });
      toast({ title: "Resolution proposal submitted", variant: "success" });
      setProposedResolution("");
      setProposalDetails("");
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

  async function handleConfirmResolve() {
    if (!dispute) return;
    setResolving(true);
    try {
      await resolveDispute(dispute.dispute_id, resolutionNote.trim() || undefined);
      toast({ title: "Dispute marked resolved", variant: "success" });
      setResolveOpen(false);
      await loadDispute();
    } catch (err) {
      toast({
        title: "Could not resolve dispute",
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
      pageSubtitle={dispute?.subject || "Case thread & evidence"}
      onLogout={handleLogout}
    >
      {loading || fetching || !user ? (
        <DashboardSkeleton />
      ) : !dispute ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-text)]">
            Dispute case not found.
          </p>
          <Link
            to="/disputes"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Disputes
          </Link>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/disputes"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Disputes
            </Link>
            {!isClosed && (
              <Button variant="primary" size="sm" onClick={() => setResolveOpen(true)}>
                <CheckCircle2 className="h-4 w-4" />
                Mark Mutual Resolution
              </Button>
            )}
          </div>

          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[var(--color-text)]">
                  {dispute.subject}
                </h2>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  Raised by <strong>{dispute.raiser_username}</strong> against{" "}
                  <strong>{dispute.respondent_username}</strong> • Opened{" "}
                  {formatDateTime(dispute.created_at)}
                </p>
              </div>
              <StatusBadge status={dispute.status} />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--color-text)]">
              {dispute.description}
            </p>

            {(dispute.resolution_note || dispute.admin_remarks) && (
              <div className="mt-4 space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs">
                {dispute.resolution_note && (
                  <p>
                    <strong>Resolution Note:</strong> {dispute.resolution_note}
                  </p>
                )}
                {dispute.admin_remarks && (
                  <p>
                    <strong>Admin Intervention Remarks:</strong> {dispute.admin_remarks}
                  </p>
                )}
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Case Thread */}
            <Card className="flex flex-col justify-between p-6">
              <div>
                <h3 className="mb-4 text-sm font-semibold text-[var(--color-text)]">
                  Case Communication Thread
                </h3>
                <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                  {!dispute.messages || dispute.messages.length === 0 ? (
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      No messages posted yet.
                    </p>
                  ) : (
                    dispute.messages.map((m) => (
                      <div
                        key={m.message_id}
                        className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--color-text)]">
                            {m.sender_username || `User #${m.sender_id}`}{" "}
                            {m.sender_role ? `(${m.sender_role})` : ""}
                          </span>
                          <span className="text-[11px] text-[var(--color-text-muted)]">
                            {formatDateTime(m.created_at)}
                          </span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-[var(--color-text-secondary)]">
                          {m.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {!isClosed && (
                <form
                  onSubmit={handleSendMessage}
                  className="mt-4 flex gap-2 border-t border-[var(--color-border)] pt-4"
                >
                  <input
                    type="text"
                    required
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Write a message on this dispute..."
                    className="flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                  />
                  <Button type="submit" size="sm" loading={sendingMsg}>
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </Button>
                </form>
              )}
            </Card>

            {/* Settlement Proposal & Evidence */}
            <div className="space-y-6">
              {!isClosed && (
                <Card className="p-6">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <Handshake className="h-4 w-4 text-[var(--color-primary)]" />
                    Submit Settlement Proposal
                  </h3>
                  <form onSubmit={handleSendProposal} className="space-y-3">
                    <input
                      type="text"
                      required
                      value={proposedResolution}
                      onChange={(e) => setProposedResolution(e.target.value)}
                      placeholder="Proposed resolution (e.g. Partial Refund / Return)"
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                    <textarea
                      required
                      rows={3}
                      value={proposalDetails}
                      onChange={(e) => setProposalDetails(e.target.value)}
                      placeholder="Proposal details and timeline..."
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                    <Button type="submit" variant="secondary" size="sm" loading={sendingProposal}>
                      Send Proposal
                    </Button>
                  </form>
                </Card>
              )}

              <DocumentUploadPanel
                category="DISPUTE"
                entityName="DISPUTE"
                entityId={dispute.dispute_id}
                readOnly={isClosed}
                title="Case Evidence Documents"
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        onConfirm={handleConfirmResolve}
        title="Resolve dispute mutually?"
        description={
          <div className="space-y-2">
            <p>Confirm that both parties have reached a mutual resolution.</p>
            <input
              type="text"
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Optional resolution summary..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
            />
          </div>
        }
        confirmLabel="Confirm Resolution"
        variant="primary"
        loading={resolving}
      />
    </DashboardShell>
  );
}
