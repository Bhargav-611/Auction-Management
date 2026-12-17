import React from "react";

interface StatusBadgeProps {
  status: string;
  label?: string;
}

export default function StatusBadge({ status, label }: StatusBadgeProps) {
  const normalized = status.toUpperCase();

  let tone =
    "border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]";

  if (
    [
      "LIVE",
      "APPROVED",
      "ACTIVE",
      "VERIFIED",
      "RESOLVED",
      "SOLD",
      "SETTLED",
      "DELIVERED",
      "PAID",
      "SUCCESS",
      "COMPLETED",
      "ADJUSTED",
    ].includes(normalized)
  ) {
    tone =
      "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success)]";
  } else if (normalized === "UPCOMING") {
    tone =
      "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-primary)]";
  } else if (
    [
      "PENDING",
      "PENDING_THIRD_PARTY_VERIFICATION",
      "PENDING_DISPATCH",
      "DISPATCHED",
      "HELD",
      "IN_REVIEW",
      "EVIDENCE_REQUIRED",
      "APPEALED",
      "OPEN",
    ].includes(normalized)
  ) {
    tone =
      "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]";
  } else if (
    [
      "REJECTED",
      "BLOCKED",
      "SUSPENDED",
      "FAILED",
      "CANCELLED",
      "UNLISTED",
      "DEFAULTED",
      "LOST",
      "FORFEITED",
    ].includes(normalized)
  ) {
    tone =
      "border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error)]";
  } else if (["UNSOLD", "DRAFT", "NOT_SUBMITTED"].includes(normalized)) {
    tone =
      "border-[var(--color-border-strong)] bg-[var(--color-surface-muted)] text-[var(--color-secondary)]";
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-xs font-medium tracking-wide whitespace-nowrap ${tone}`}
    >
      {normalized === "LIVE" && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]"
        />
      )}
      {label || status.replace(/_/g, " ")}
    </span>
  );
}
