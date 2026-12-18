"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Eye, FileText, Trash2, Upload } from "lucide-react";
import DocumentTypeSelect from "@/components/DocumentTypeSelect";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  DocumentCategory,
  UploadedDocument,
  deletePrivateDocument,
  listEntityDocuments,
  openProtectedDocument,
  uploadPrivateDocument,
} from "@/lib/api";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

interface DocumentUploadPanelProps {
  category: DocumentCategory;
  entityName:
    | "USER"
    | "KYC"
    | "PRODUCT"
    | "PRODUCT_REQUEST"
    | "ORDER"
    | "TRANSACTION"
    | "INVOICE"
    | "DISPUTE";
  entityId: string | number | null;
  ensureEntityId?: () => Promise<string | number>;
  includeCommon?: boolean;
  uniqueByType?: boolean;
  repeatableTypes?: string[];
  alwaysExcludeTypes?: string[];
  allowedValues?: string[];
  deletableTypes?: string[];
  readOnly?: boolean;
  onDocumentsChange?: (docs: UploadedDocument[]) => void;
  title?: string;
}

export default function DocumentUploadPanel({
  category,
  entityName,
  entityId,
  ensureEntityId,
  includeCommon = true,
  uniqueByType = false,
  repeatableTypes = ["OTHER"],
  alwaysExcludeTypes = [],
  allowedValues,
  deletableTypes,
  readOnly = false,
  onDocumentsChange,
  title = "Documents",
}: DocumentUploadPanelProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [documentType, setDocumentType] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [loadingList, setLoadingList] = useState(Boolean(entityId));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateDocuments = useCallback(
    (updater: (prev: UploadedDocument[]) => UploadedDocument[]) => {
      setDocuments((prev) => {
        const next = updater(prev);
        onDocumentsChange?.(next);
        return next;
      });
    },
    [onDocumentsChange]
  );

  useEffect(() => {
    if (!entityId) {
      Promise.resolve().then(() => {
        setDocuments([]);
        setLoadingList(false);
      });
      return;
    }

    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoadingList(true);
        return listEntityDocuments(entityName, entityId);
      })
      .then((res) => {
        if (!cancelled) {
          const items = res.data || [];
          setDocuments(items);
          onDocumentsChange?.(items);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load uploaded documents."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [entityName, entityId, onDocumentsChange]);

  const handleTypeChange = useCallback((val: string) => {
    setDocumentType(val);
  }, []);

  const repeatableSet = useMemo(() => new Set(repeatableTypes), [repeatableTypes]);

  const excludedDocumentTypes = useMemo(() => {
    const uniqueUploaded = uniqueByType
      ? documents
          .map((d) => d.document_type)
          .filter((type) => !repeatableSet.has(type))
      : [];
    return Array.from(new Set([...alwaysExcludeTypes, ...uniqueUploaded]));
  }, [uniqueByType, documents, repeatableSet, alwaysExcludeTypes]);

  function handleFileSelect(file: File | null) {
    setError(null);
    if (file && file.size > MAX_FILE_SIZE_BYTES) {
      const msg = "File size must not exceed 5 MB.";
      setError(msg);
      toast({ title: "File too large", description: msg, variant: "error" });
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!documentType) {
      setError("Please select a document type.");
      return;
    }
    if (!selectedFile) {
      setError("Please choose a file to upload.");
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setError("File size must not exceed 5 MB.");
      return;
    }

    setUploading(true);
    try {
      let resolvedEntityId = entityId;
      if (!resolvedEntityId) {
        if (!ensureEntityId) {
          throw new Error("Please complete the required details above first.");
        }
        resolvedEntityId = await ensureEntityId();
      }

      const formData = new FormData();
      formData.append("entity_name", entityName);
      formData.append("entity_id", String(resolvedEntityId));
      formData.append("category", category);
      formData.append("document_type", documentType);
      formData.append("file", selectedFile);

      const res = await uploadPrivateDocument(formData);
      if (res.data) {
        const uploadedDoc = res.data;
        updateDocuments((prev) => [
          uploadedDoc,
          ...prev.filter(
            (d) =>
              repeatableSet.has(d.document_type) ||
              d.document_type !== uploadedDoc.document_type
          ),
        ]);
      } else {
        const listRes = await listEntityDocuments(entityName, resolvedEntityId);
        const items = listRes.data || [];
        updateDocuments(() => items);
      }

      toast({
        title: "Document uploaded",
        description: res.data?.document_label || documentType,
        variant: "success",
      });
      setSelectedFile(null);
      setDocumentType("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      const msg =
        err instanceof ApiError && err.errors.length > 0
          ? err.errors[0].message || err.message
          : err instanceof Error
            ? err.message
            : "Upload failed.";
      setError(msg);
      toast({ title: "Upload failed", description: msg, variant: "error" });
    } finally {
      setUploading(false);
    }
  }

  async function handleView(docId: string | number) {
    setError(null);
    try {
      await openProtectedDocument(docId);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to open document.";
      setError(msg);
      toast({ title: "Access error", description: msg, variant: "error" });
    }
  }

  async function handleDelete(docId: string | number) {
    setError(null);
    try {
      await deletePrivateDocument(docId);
      updateDocuments((prev) =>
        prev.filter((d) => String(d.document_id) !== String(docId))
      );
      toast({ title: "Document removed", variant: "success" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Delete failed.";
      setError(msg);
      toast({ title: "Delete failed", description: msg, variant: "error" });
    }
  }

  const canDeleteDoc = (docType: string) => {
    if (readOnly) return false;
    if (!deletableTypes) return true;
    return deletableTypes.includes(docType);
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            {title}
          </h2>
          {!readOnly && (
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Max file size: 5 MB (JPG, PNG, WEBP, PDF)
            </p>
          )}
        </div>
        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)]">
          Category: {category}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-4 py-2.5 text-sm text-[var(--color-error)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!readOnly && (
        <form onSubmit={handleUpload} className="mt-5 grid gap-4 sm:grid-cols-2">
          <DocumentTypeSelect
            category={category}
            includeCommon={includeCommon}
            allowedValues={allowedValues}
            excludeValues={excludedDocumentTypes}
            emptyMessage="All document types have already been uploaded"
            value={documentType}
            onChange={handleTypeChange}
            required
          />

          <div>
            <label
              htmlFor="private-doc-file"
              className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
            >
              Choose File (Max 5 MB) *
            </label>
            <input
              ref={fileInputRef}
              id="private-doc-file"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
              className="block w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] file:mr-3 file:rounded-[var(--radius-sm)] file:border-0 file:bg-[var(--color-surface-muted)] file:px-3 file:py-1 file:text-xs file:font-medium file:text-[var(--color-text)] hover:file:bg-[var(--color-border)]"
            />
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" loading={uploading}>
              <Upload className="h-4 w-4" />
              Upload Document
            </Button>
          </div>
        </form>
      )}

      <div className={readOnly ? "mt-4" : "mt-6 border-t border-[var(--color-border)] pt-5"}>
        <h3 className="text-sm font-semibold text-[var(--color-text)]">
          Uploaded Documents ({documents.length})
        </h3>

        {loadingList ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : documents.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
            No documents uploaded yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                  <th className="px-4 py-2.5">Document</th>
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Uploaded</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {documents.map((doc) => (
                  <tr key={doc.document_id}>
                    <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                      <span className="inline-flex items-center gap-2">
                        <FileText className="h-4 w-4 text-[var(--color-accent)]" />
                        {doc.document_label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-secondary)]">
                      {doc.document_type}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleView(doc.document_id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        {canDeleteDoc(doc.document_type) && (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => handleDelete(doc.document_id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
