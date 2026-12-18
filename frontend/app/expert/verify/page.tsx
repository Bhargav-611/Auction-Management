"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import PublicHeader from "@/components/layout/PublicHeader";
import DocumentTypeSelect from "@/components/DocumentTypeSelect";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  ExpertPortalAccessData,
  expertAccessProduct,
  expertSubmitVerification,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15";

function ExpertVerifyContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const urlToken = searchParams.get("token") || "";

  const [tokenInput, setTokenInput] = useState(urlToken);
  const [activeToken, setActiveToken] = useState(urlToken);
  const [portalData, setPortalData] = useState<ExpertPortalAccessData | null>(null);
  const [loading, setLoading] = useState(Boolean(urlToken));
  const [error, setError] = useState<string | null>(null);
  const [submittedDecision, setSubmittedDecision] = useState<"APPROVED" | "REJECTED" | null>(null);

  // Evaluation form
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [remarks, setRemarks] = useState("");
  const [reportDocs, setReportDocs] = useState<
    Array<{ document_type: string; document_link: string }>
  >([]);
  const [newDocType, setNewDocType] = useState("EXPERT_VERIFICATION_REPORT");
  const [newDocLink, setNewDocLink] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadToken = useCallback(async (tok: string) => {
    if (!tok.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await expertAccessProduct(tok.trim());
      setPortalData(res.data || null);
      setActiveToken(tok.trim());
    } catch (err) {
      setPortalData(null);
      setError(
        err instanceof ApiError ? err.message : "Invalid or expired verification link."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!urlToken) return;
    const id = window.setTimeout(() => {
      void loadToken(urlToken);
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadToken, urlToken]);

  function handleAddDoc() {
    if (!newDocType || !newDocLink.trim()) {
      toast({ title: "Select document type and link", variant: "warning" });
      return;
    }
    setReportDocs((prev) => [
      ...prev,
      { document_type: newDocType, document_link: newDocLink.trim() },
    ]);
    setNewDocLink("");
  }

  async function handleSubmitDecision() {
    setSubmitting(true);
    try {
      await expertSubmitVerification({
        token: activeToken,
        decision,
        estimated_min_price: decision === "APPROVED" ? Number(minPrice) : undefined,
        estimated_max_price: decision === "APPROVED" ? Number(maxPrice) : undefined,
        remarks: remarks.trim(),
        documents: reportDocs.length > 0 ? reportDocs : undefined,
      });
      setSubmittedDecision(decision);
      setConfirmOpen(false);
      toast({
        title: `Verification ${decision.toLowerCase()}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Submission failed",
        description: err instanceof ApiError ? err.message : "Unable to submit decision.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <PublicHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <p className="text-xs font-semibold tracking-wider text-[var(--color-accent)] uppercase">
            Third-Party Specialist Portal
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--color-primary)]">
            Lot Authentication &amp; Appraisal
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Single-use secure verification workspace valid for 72 hours from dispatch.
          </p>
        </div>

        {submittedDecision ? (
          <Card className="p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--color-success)]" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--color-text)]">
              Verification Report Submitted
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Your decision (<StatusBadge status={submittedDecision} />) has been recorded and the consignor has been notified.
            </p>
          </Card>
        ) : (
          <>
            {!portalData && (
              <Card className="mb-6 p-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadToken(tokenInput);
                  }}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <div className="relative flex-1">
                    <KeyRound className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--color-text-secondary)]" />
                    <input
                      type="text"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Paste verification token from your email..."
                      className={`${INPUT_CLASS} pl-9 font-mono text-xs`}
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" loading={loading}>
                    Access Lot
                  </Button>
                </form>
              </Card>
            )}

            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-44 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            ) : error ? (
              <Card className="border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-6 text-sm text-[var(--color-error)]">
                {error}
              </Card>
            ) : portalData ? (
              <div className="space-y-6">
                {/* Product Inspection Summary */}
                <Card className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                    <div>
                      <p className="text-xs font-medium text-[var(--color-text-secondary)]">
                        Assigned Expert: <strong className="text-[var(--color-text)]">{portalData.expert_name}</strong>
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-semibold text-[var(--color-primary)]">
                        {portalData.product.title}
                      </h2>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        {portalData.product.category_name} · Condition: {portalData.product.condition}
                        {portalData.product.brand ? ` · Brand: ${portalData.product.brand}` : ""}
                        {portalData.product.serial_number ? ` · Serial: ${portalData.product.serial_number}` : ""}
                      </p>
                    </div>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1 text-xs text-[var(--color-text-secondary)]">
                      Expires: {formatDateTime(portalData.token_expires_at)}
                    </span>
                  </div>

                  <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text)]">
                    {portalData.product.description}
                  </p>

                  <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                    <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                      Consignor Uploaded Evidence ({portalData.product.documents.length})
                    </h3>
                    {portalData.product.documents.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
                        No documents attached by seller.
                      </p>
                    ) : (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {portalData.product.documents.map((doc) => (
                          <a
                            key={doc.document_id}
                            href={doc.document_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
                              {doc.document_type.replace(/_/g, " ")}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-secondary)]" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>

                {/* Decision Form */}
                <Card className="p-6">
                  <h2 className="inline-flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                    Submit Authentication Decision
                  </h2>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setConfirmOpen(true);
                    }}
                    className="mt-4 space-y-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setDecision("APPROVED")}
                        className={`min-h-[44px] rounded-[var(--radius-sm)] border px-4 py-2 text-sm font-medium transition-colors ${
                          decision === "APPROVED"
                            ? "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]"
                            : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]"
                        }`}
                      >
                        Approve &amp; Valuate Lot
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecision("REJECTED")}
                        className={`min-h-[44px] rounded-[var(--radius-sm)] border px-4 py-2 text-sm font-medium transition-colors ${
                          decision === "REJECTED"
                            ? "border-[var(--color-error)] bg-[var(--color-error-bg)] text-[var(--color-error)]"
                            : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]"
                        }`}
                      >
                        Reject Lot
                      </button>
                    </div>

                    {decision === "APPROVED" && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                            Estimated Min Price *
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            required
                            value={minPrice}
                            onChange={(e) => setMinPrice(e.target.value)}
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                            Estimated Max Price *
                          </label>
                          <input
                            type="number"
                            min={minPrice || "1"}
                            step="0.01"
                            required
                            value={maxPrice}
                            onChange={(e) => setMaxPrice(e.target.value)}
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                        Inspection Remarks *
                      </label>
                      <textarea
                        rows={4}
                        required
                        minLength={3}
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        placeholder="Provide authenticity findings, condition assessment, or rejection grounds..."
                        className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                      />
                    </div>

                    {/* Optional Appraisal Document Links */}
                    <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                      <p className="text-xs font-semibold text-[var(--color-text)]">
                        Attach Verification Report Links (Optional)
                      </p>
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-12">
                        <div className="sm:col-span-4">
                          <DocumentTypeSelect
                            category="PRODUCT"
                            includeCommon={false}
                            allowedValues={["EXPERT_VERIFICATION_REPORT"]}
                            value={newDocType}
                            onChange={setNewDocType}
                          />
                        </div>
                        <div className="sm:col-span-6">
                          <input
                            type="url"
                            value={newDocLink}
                            onChange={(e) => setNewDocLink(e.target.value)}
                            placeholder="https://..."
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <Button
                            type="button"
                            variant="secondary"
                            className="w-full"
                            onClick={handleAddDoc}
                          >
                            <Plus className="h-4 w-4" />
                            Add
                          </Button>
                        </div>
                      </div>
                      {reportDocs.length > 0 && (
                        <ul className="mt-3 space-y-1.5">
                          {reportDocs.map((d, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs"
                            >
                              <span className="truncate">
                                <strong>{d.document_type}:</strong> {d.document_link}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setReportDocs((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="ml-2 text-[var(--color-error)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        variant={decision === "APPROVED" ? "primary" : "danger"}
                      >
                        Submit {decision === "APPROVED" ? "Approval" : "Rejection"}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            ) : null}
          </>
        )}
      </main>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleSubmitDecision}
        loading={submitting}
        title="Confirm Verification Submission"
        description="Your verification token can only be used once. Submitting this appraisal will immediately update the lot status."
        confirmLabel={`Confirm ${decision}`}
        variant={decision === "APPROVED" ? "primary" : "danger"}
      />
    </div>
  );
}

export default function ExpertVerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <div className="mx-auto max-w-4xl">
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      }
    >
      <ExpertVerifyContent />
    </Suspense>
  );
}
