"use client";

import React, { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { API_BASE_URL, getStoredAccessToken } from "@/lib/api";

interface ProtectedImageProps {
  documentId?: string | number;
  src?: string;
  alt: string;
  className?: string;
}

export default function ProtectedImage({
  documentId,
  src,
  alt,
  className = "h-full w-full object-cover",
}: ProtectedImageProps) {
  const isDirectHttp = Boolean(
    src && (src.startsWith("http://") || src.startsWith("https://"))
  );
  const [fetchedUrl, setFetchedUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isDirectHttp || !documentId) return;

    let cancelled = false;
    let createdObjectUrl: string | null = null;
    const headers: Record<string, string> = {};
    const token = getStoredAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(`${API_BASE_URL}/documents/${documentId}`, {
      headers,
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load image");
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const json = await res.json();
          const link = json?.data?.signed_url || json?.data?.document_link;
          if (!cancelled && link) setFetchedUrl(link);
          return;
        }
        const blob = await res.blob();
        createdObjectUrl = URL.createObjectURL(blob);
        if (!cancelled) setFetchedUrl(createdObjectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [documentId, isDirectHttp]);

  const resolvedUrl = isDirectHttp ? src! : fetchedUrl;

  if (!resolvedUrl || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]">
        <ImageIcon className="h-7 w-7 opacity-60" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedUrl}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
