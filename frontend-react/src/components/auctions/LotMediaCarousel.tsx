import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Play,
} from "lucide-react";
import ProtectedImage from "@/components/ui/ProtectedImage";
import { API_BASE_URL, UploadedDocument, getStoredAccessToken } from "@/api";

interface LotMediaCarouselProps {
  mediaDocs: UploadedDocument[];
  onInspect?: (doc: UploadedDocument) => void;
}

function ProtectedVideo({
  documentId,
  src,
}: {
  documentId: string | number;
  src?: string;
}) {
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
        if (!res.ok) throw new Error("Failed to load video");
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
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--color-secondary)] text-[var(--color-text-inverse)]/80">
        <Film className="h-8 w-8 opacity-75" />
        <span className="text-xs">Video preview unavailable</span>
      </div>
    );
  }

  return (
    <video
      key={resolvedUrl}
      src={resolvedUrl}
      controls
      playsInline
      preload="metadata"
      onError={() => setFailed(true)}
      className="h-full w-full bg-[var(--color-secondary)] object-contain"
    />
  );
}

export default function LotMediaCarousel({
  mediaDocs,
  onInspect,
}: LotMediaCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (mediaDocs.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text-secondary)]">
        <ImageIcon className="h-7 w-7 opacity-50" />
        <span>No lot photos or videos attached.</span>
      </div>
    );
  }

  const safeIndex = activeIndex >= mediaDocs.length ? 0 : activeIndex;
  const activeDoc = mediaDocs[safeIndex];
  const isVideo = activeDoc.document_type === "PRODUCT_VIDEO";

  const goPrev = () =>
    setActiveIndex((safeIndex - 1 + mediaDocs.length) % mediaDocs.length);
  const goNext = () => setActiveIndex((safeIndex + 1) % mediaDocs.length);

  return (
    <div
      className="space-y-3"
      tabIndex={0}
      onKeyDown={(e) => {
        if (mediaDocs.length <= 1) return;
        if (e.key === "ArrowLeft") goPrev();
        if (e.key === "ArrowRight") goNext();
      }}
      aria-label="Lot photos and videos slider"
    >
      {/* Active Slide Stage */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
        {isVideo ? (
          <ProtectedVideo
            documentId={activeDoc.document_id}
            src={activeDoc.document_link}
          />
        ) : (
          <ProtectedImage
            documentId={activeDoc.document_id}
            src={activeDoc.document_link}
            alt={activeDoc.document_label || activeDoc.document_type}
            className="h-full w-full object-contain"
          />
        )}

        {/* Top Badges */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2.5 py-1 text-[11px] font-medium text-[var(--color-primary)] shadow-sm">
            {isVideo ? (
              <Film className="h-3 w-3 text-[var(--color-accent)]" />
            ) : (
              <ImageIcon className="h-3 w-3 text-[var(--color-accent)]" />
            )}
            {isVideo ? "Video" : "Photo"}
          </span>
          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2 py-1 text-[11px] font-medium tabular-nums text-[var(--color-text-secondary)] shadow-sm">
            {safeIndex + 1} / {mediaDocs.length}
          </span>
        </div>

        {/* Inspect Full Media Button */}
        {onInspect && (
          <button
            type="button"
            onClick={() => onInspect(activeDoc)}
            className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2.5 py-1 text-xs font-medium text-[var(--color-primary)] shadow-sm hover:bg-[var(--color-surface)]"
          >
            <ExternalLink className="h-3 w-3" />
            Open
          </button>
        )}

        {/* Previous / Next Controls */}
        {mediaDocs.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous media slide"
              className="absolute top-1/2 left-2.5 -translate-y-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/90 p-2 text-[var(--color-primary)] shadow-sm transition hover:bg-[var(--color-surface)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next media slide"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/90 p-2 text-[var(--color-primary)] shadow-sm transition hover:bg-[var(--color-surface)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Horizontal Thumbnail Slide Bar */}
      {mediaDocs.length > 1 && (
        <div
          className="flex gap-2.5 overflow-x-auto pb-1"
          role="listbox"
          aria-label="Media slide thumbnails"
        >
          {mediaDocs.map((doc, idx) => {
            const thumbIsVideo = doc.document_type === "PRODUCT_VIDEO";
            const selected = idx === safeIndex;
            return (
              <button
                key={doc.document_id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => setActiveIndex(idx)}
                className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border transition ${
                  selected
                    ? "border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/25"
                    : "border-[var(--color-border)] opacity-75 hover:opacity-100"
                }`}
              >
                {thumbIsVideo ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[var(--color-secondary)] text-[var(--color-text-inverse)]">
                    <Play className="h-4 w-4 fill-current" />
                    <span className="text-[10px] font-medium">Video</span>
                  </div>
                ) : (
                  <ProtectedImage
                    documentId={doc.document_id}
                    src={doc.document_link}
                    alt={`Slide ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
