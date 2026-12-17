import React from "react";

interface StatusBadgeProps {
  status: string;
  label?: string;
}

export default function StatusBadge({ status, label }: StatusBadgeProps) {
  const normalized = status.toUpperCase();

  let tone =
    "border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]";

  if (["APPROVED", "ACTIVE", "VERIFIED", "RESOLVED", "SOLD", "SETTLED"].includes(normalized)) {
    tone =
      "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success)]";
  } else if (["PENDING", "IN_REVIEW", "EVIDENCE_REQUIRED", "APPEALED", "UPCOMING", "LIVE"].includes(normalized)) {
    tone =
      "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]";
  } else if (["REJECTED", "BLOCKED", "SUSPENDED", "FAILED", "CANCELLED", "DEFAULTED"].includes(normalized)) {
    tone =
      "border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error)]";
  }

  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-xs font-medium tracking-wide ${tone}`}
    >
      {label || status.replace(/_/g, " ")}
    </span>
  );
}
