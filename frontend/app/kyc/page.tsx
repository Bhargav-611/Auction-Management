"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import DocumentUploadPanel from "@/components/DocumentUploadPanel";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  AuthUser,
  DocumentTypeOption,
  MyKycData,
  UploadedDocument,
  fetchDocumentTypes,
  getCurrentUser,
  getMyKyc,
  logoutUser,
  resubmitMyKyc,
  submitMyKyc,
  updateMyBankDetails,
} from "@/lib/api";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:cursor-not-allowed disabled:bg-[var(--color-surface-muted)] disabled:text-[var(--color-text-secondary)]";

export default function KycPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [kycData, setKycData] = useState<MyKycData | null>(null);
  const [requiredDocTypes, setRequiredDocTypes] = useState<DocumentTypeOption[]>([]);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [accountHolderName, setAccountHolderName] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCurrentUser(), getMyKyc(), fetchDocumentTypes("KYC")])
      .then(([meRes, kycRes, docTypes]) => {
        if (cancelled) return;
        if (meRes.data) setUser(meRes.data);
        setRequiredDocTypes(docTypes);
        if (kycRes.data) {
          setKycData(kycRes.data);
          setUploadedDocs(kycRes.data.documents || []);
          if (kycRes.data.kyc) {
            setAccountHolderName(kycRes.data.kyc.account_holder_name || "");
            setIfscCode(kycRes.data.kyc.ifsc_code || "");
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/auth");
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load KYC.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleLogout() {
    await logoutUser();
    router.push("/auth");
  }

  const ensureDraftKycId = useCallback(async () => {
    if (kycData?.kyc?.kyc_id) {
      return kycData.kyc.kyc_id;
    }

    const trimmedHolder = accountHolderName.trim();
    const cleanIfsc = ifscCode.trim().toUpperCase();
    if (trimmedHolder.length < 2) {
      throw new Error("Enter Account Holder Name before uploading documents.");
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      throw new Error(
        "Enter a valid IFSC Code (e.g. HDFC0001234) before uploading documents."
      );
    }

    const bankRes = await updateMyBankDetails({
      account_holder_name: trimmedHolder,
      ifsc_code: cleanIfsc,
    });
    const refreshed = await getMyKyc();
    if (refreshed.data) {
      setKycData(refreshed.data);
    }
    const createdId = refreshed.data?.kyc?.kyc_id || bankRes.data?.kyc_id;
    if (!createdId) {
      throw new Error("Unable to initialize KYC draft.");
    }
    return createdId;
  }, [kycData, accountHolderName, ifscCode]);

  const handleDocumentsChange = useCallback((docs: UploadedDocument[]) => {
    setUploadedDocs(docs);
  }, []);

  const status = kycData?.kyc_status || "NOT_SUBMITTED";
  const kycId = kycData?.kyc?.kyc_id || null;

  const isNotSubmitted = status === "NOT_SUBMITTED";
  const isRejected = status === "REJECTED";
  const isSubmittedLocked = status === "PENDING" || status === "APPROVED";
  const canEdit = isNotSubmitted || isRejected;

  const uploadedTypeSet = useMemo(
    () => new Set(uploadedDocs.map((d) => d.document_type)),
    [uploadedDocs]
  );

  const allRequiredDocsUploaded =
    requiredDocTypes.length > 0 &&
    requiredDocTypes.every((t) => uploadedTypeSet.has(t.value));

  const missingDocLabels = useMemo(
    () =>
      requiredDocTypes
        .filter((t) => !uploadedTypeSet.has(t.value))
        .map((t) => t.label),
    [requiredDocTypes, uploadedTypeSet]
  );

  async function handleSubmitKyc(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (isRejected && kycId) {
        await resubmitMyKyc(kycId, {
          account_holder_name: accountHolderName.trim(),
          ifsc_code: ifscCode.trim().toUpperCase(),
        });
        toast({
          title: "KYC resubmitted",
          description: "Your updated KYC is now pending admin review.",
          variant: "success",
        });
      } else {
        await submitMyKyc({
          account_holder_name: accountHolderName.trim(),
          ifsc_code: ifscCode.trim().toUpperCase(),
        });
        toast({
          title: "KYC submitted",
          description: "Your KYC request is now pending verification.",
          variant: "success",
        });
      }

      const [meRes, refreshed] = await Promise.all([
        getCurrentUser(),
        getMyKyc(),
      ]);
      if (meRes.data) setUser(meRes.data);
      if (refreshed.data) {
        setKycData(refreshed.data);
        setUploadedDocs(refreshed.data.documents || []);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError && err.errors.length > 0
          ? err.errors[0].message || err.message
          : err instanceof Error
            ? err.message
            : "KYC submission failed.";
      setError(msg);
      toast({ title: "KYC error", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="KYC & Bank Verification"
      pageSubtitle="Complete identity and bank verification to bid and consign lots."
      onLogout={handleLogout}
    >
      {loading ? (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-4 w-80" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status & Bank Details Card */}
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                  {isSubmittedLocked
                    ? "KYC Submission Status"
                    : "KYC Verification Details"}
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {status === "PENDING"
                    ? "Your KYC details and documents have been submitted and are awaiting admin review."
                    : status === "APPROVED"
                      ? "Your identity and bank verification are approved."
                      : isRejected
                        ? "Corrections or document updates were requested. You can update your details or replace any document below."
                        : "Enter your bank details, upload all required KYC documents, and submit your request."}
                </p>
              </div>
              <StatusBadge status={status} />
            </div>

            {status === "PENDING" && (
              <div className="mt-4 flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning)]">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  KYC request submitted. Editing is locked while under review.
                </span>
              </div>
            )}

            {status === "APPROVED" && (
              <div className="mt-4 flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-4 py-3 text-sm text-[var(--color-success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  KYC approved. You are verified to bid and consign on Voltage
                  Bids.
                </span>
              </div>
            )}

            {kycData?.kyc?.admin_remarks && (
              <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning)]">
                <strong>Admin Remarks:</strong> {kycData.kyc.admin_remarks}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-4 py-3 text-sm text-[var(--color-error)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form
              id="kyc-submit-form"
              onSubmit={handleSubmitKyc}
              className="mt-6 grid gap-4 sm:grid-cols-2"
            >
              <div>
                <label
                  htmlFor="kyc-holder"
                  className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                >
                  Account Holder Name *
                </label>
                <input
                  id="kyc-holder"
                  type="text"
                  value={accountHolderName}
                  disabled={!canEdit}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  placeholder="Bhargav Patel"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="kyc-ifsc"
                  className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                >
                  IFSC Code *
                </label>
                <input
                  id="kyc-ifsc"
                  type="text"
                  value={ifscCode}
                  disabled={!canEdit}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="HDFC0001234"
                  className={`${INPUT_CLASS} uppercase`}
                />
              </div>
            </form>
          </Card>

          {/* Document Upload / Status Section */}
          <DocumentUploadPanel
            category="KYC"
            entityName="KYC"
            entityId={kycId}
            ensureEntityId={isNotSubmitted ? ensureDraftKycId : undefined}
            includeCommon
            uniqueByType={isNotSubmitted}
            readOnly={!canEdit}
            onDocumentsChange={handleDocumentsChange}
            title="KYC Verification Documents"
          />

          {/* Required Documents Checklist & Submit Option */}
          {canEdit && (
            <Card className="p-6">
              <div className="mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Required Documents Checklist
                  </h3>
                  <span className="tabular-nums text-xs font-medium text-[var(--color-text-secondary)]">
                    {requiredDocTypes.length - missingDocLabels.length} /{" "}
                    {requiredDocTypes.length} uploaded
                  </span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {requiredDocTypes.map((docType) => {
                    const done = uploadedTypeSet.has(docType.value);
                    return (
                      <div
                        key={docType.value}
                        className={`flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium ${
                          done
                            ? "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success)]"
                            : "border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)]"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{docType.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {!allRequiredDocsUploaded ? (
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Upload all required KYC documents above to enable{" "}
                  <strong>{isRejected ? "Resubmit KYC" : "Submit KYC"}</strong>.
                  Missing:{" "}
                  <span className="font-medium text-[var(--color-text)]">
                    {missingDocLabels.join(", ")}
                  </span>
                </p>
              ) : (
                <Button
                  type="submit"
                  form="kyc-submit-form"
                  loading={submitting}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {isRejected ? "Resubmit KYC" : "Submit KYC"}
                </Button>
              )}
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
