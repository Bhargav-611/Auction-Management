"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import {
  DocumentCategory,
  DocumentTypeOption,
  fetchDocumentTypes,
} from "@/lib/api";

interface DocumentTypeSelectProps {
  category: DocumentCategory | string;
  includeCommon?: boolean;
  allowedValues?: string[];
  excludeValues?: string[];
  emptyMessage?: string;
  value: string;
  onChange: (value: string, option?: DocumentTypeOption) => void;
  id?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string | null;
}

export default function DocumentTypeSelect({
  category,
  includeCommon = false,
  allowedValues,
  excludeValues = [],
  emptyMessage,
  value,
  onChange,
  id = "document-type-select",
  label = "Document Type",
  placeholder = "Select document type",
  required = false,
  disabled = false,
  error = null,
}: DocumentTypeSelectProps) {
  const [options, setOptions] = useState<DocumentTypeOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoad = useCallback(() => {
    setFetchError(null);
    setLoading(true);
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    Promise.resolve()
      .then(() => {
        setLoading(true);
        setFetchError(null);
        return fetchDocumentTypes(category, includeCommon, controller.signal);
      })
      .then((items) => {
        if (controller.signal.aborted) return;
        setOptions(items);
        if (value && !items.some((item) => item.value === value)) {
          onChange("", undefined);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setOptions([]);
        setFetchError(
          err instanceof Error
            ? err.message
            : "Unable to load document types."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [category, includeCommon, reloadTick, value, onChange]);

  const allowedSet = useMemo(
    () => (allowedValues ? new Set(allowedValues) : null),
    [allowedValues]
  );
  const excludeSet = useMemo(() => new Set(excludeValues), [excludeValues]);
  const visibleOptions = useMemo(
    () =>
      options.filter(
        (opt) =>
          (!allowedSet || allowedSet.has(opt.value)) &&
          !excludeSet.has(opt.value)
      ),
    [options, allowedSet, excludeSet]
  );

  const effectiveValue =
    (allowedSet && value && !allowedSet.has(value)) || excludeSet.has(value)
      ? ""
      : value;
  const selectedOption = visibleOptions.find(
    (opt) => opt.value === effectiveValue
  );
  const isEmpty = !loading && !fetchError && visibleOptions.length === 0;
  const isDisabled = disabled || loading || Boolean(fetchError) || isEmpty;

  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
        >
          {label} {required ? "*" : ""}
        </label>
      )}

      <select
        id={id}
        value={effectiveValue}
        disabled={isDisabled}
        required={required}
        onChange={(e) => {
          const nextValue = e.target.value;
          const match = visibleOptions.find((opt) => opt.value === nextValue);
          onChange(nextValue, match);
        }}
        className="w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:cursor-not-allowed disabled:bg-[var(--color-surface-muted)] disabled:text-[var(--color-text-secondary)]"
      >
        {loading ? (
          <option value="">Loading document types...</option>
        ) : fetchError ? (
          <option value="">Unavailable — see error below</option>
        ) : isEmpty ? (
          <option value="">
            {emptyMessage || `No document types available for ${category}`}
          </option>
        ) : (
          <>
            <option value="">{placeholder}</option>
            {visibleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </>
        )}
      </select>

      {selectedOption && (
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          {selectedOption.description}
        </p>
      )}

      {fetchError && (
        <div
          role="alert"
          className="mt-2 flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3 py-2 text-xs text-[var(--color-error)]"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {fetchError}
          </span>
          <button
            type="button"
            onClick={retryLoad}
            className="inline-flex shrink-0 items-center gap-1 font-semibold underline hover:no-underline"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {error && (
        <p className="mt-1 text-xs text-[var(--color-error)]">{error}</p>
      )}
    </div>
  );
}
