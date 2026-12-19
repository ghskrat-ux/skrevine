/** Lazy media previews for form fields and table cells (never executes barcodes or renders raw HTML). */
import React, { useState } from "react";
import { useTranslate } from "@refinedev/core";
import { FileText, Film, Image as ImageIcon, Pause, Play, QrCode, Trash2, Volume2 } from "lucide-react";
import {
  skFormatBytes,
  skFormatDuration,
  skIsMediaValue,
  skSafeMediaUrl,
  type SkMediaFieldType,
  type SkMediaValue,
} from "../types";

export interface SkUploadProgressBarProps {
  progress: number;
  onCancel?: () => void;
  isAr?: boolean;
}

export const SkUploadProgressBar: React.FC<SkUploadProgressBarProps> = ({
  progress,
  onCancel,
  isAr = true,
}) => {
  const t = useTranslate();
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-2 sk-text-xs text-slate-700 dark:text-slate-200">
        <span>{t("sk.media.uploading", undefined, isAr ? "جارٍ الرفع..." : "Uploading...")}</span>
        <span className="tabular-nums font-mono">{pct}%</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div className="h-full bg-sky-600 transition-all duration-150" style={{ width: `${pct}%` }} />
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="sk-touch-target sk-focus-ring min-h-[44px] px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 sk-text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            {t("sk.media.cancel", undefined, isAr ? "إلغاء" : "Cancel")}
          </button>
        )}
      </div>
    </div>
  );
};

export interface SkMediaPreviewProps {
  value: SkMediaValue;
  kind: SkMediaFieldType;
  onRemove?: () => void;
  readOnly?: boolean;
  isAr?: boolean;
}

export const SkMediaPreview: React.FC<SkMediaPreviewProps> = ({
  value,
  kind,
  onRemove,
  readOnly = false,
  isAr = true,
}) => {
  const t = useTranslate();
  const [imgFailed, setImgFailed] = useState(false);
  const safeUrl = skSafeMediaUrl(value.url);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {(kind === "image" || kind === "signature") && safeUrl && !imgFailed ? (
          <img
            src={safeUrl}
            alt={value.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-16 h-16 rounded-md border border-slate-200 dark:border-slate-600 shrink-0 ${
              kind === "signature" ? "bg-white object-contain p-1" : "object-cover"
            }`}
          />
        ) : kind === "audio" && safeUrl ? (
          <audio src={safeUrl} controls preload="none" className="max-w-full h-10" />
        ) : kind === "video" && safeUrl ? (
          <video src={safeUrl} controls preload="none" className="w-40 max-h-28 rounded-md bg-black" />
        ) : (
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-500 shrink-0">
            {kind === "image" ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-0.5 sk-text-xs">
          <div className="font-medium text-slate-800 dark:text-slate-100 truncate">{value.name}</div>
          <div className="text-slate-500 dark:text-slate-400 tabular-nums font-mono">
            {skFormatBytes(value.size)}
            {value.width && value.height ? ` · ${value.width}×${value.height}` : ""}
            {value.duration ? ` · ${skFormatDuration(value.duration)}` : ""}
          </div>
        </div>
      </div>

      {!readOnly && onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("sk.media.remove", undefined, isAr ? "إزالة" : "Remove")}
          className="sk-touch-target sk-focus-ring inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-md border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export interface SkMediaCellProps {
  kind: SkMediaFieldType;
  value: unknown;
  alt?: string;
  isAr?: boolean;
}

export const SkMediaCell: React.FC<SkMediaCellProps> = ({ kind, value, alt = "", isAr = true }) => {
  const [activated, setActivated] = useState(false);
  const [failed, setFailed] = useState(false);

  if (kind === "barcode") {
    const text = typeof value === "string" ? value : skIsMediaValue(value) ? value.name : String(value ?? "");
    return (
      <span className="inline-flex items-center gap-1.5 font-mono sk-text-xs text-slate-800 dark:text-slate-100">
        <QrCode className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  const media: SkMediaValue | null = skIsMediaValue(value)
    ? value
    : typeof value === "string" && value
    ? { url: value, name: alt || value.split("/").pop() || "file", mime: "", size: 0 }
    : null;

  if (!media) return <span className="text-slate-400">—</span>;
  const safeUrl = skSafeMediaUrl(media.url);

  if (kind === "image" || kind === "signature") {
    if (!safeUrl || failed) {
      return (
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 bg-slate-100 text-slate-400">
          <ImageIcon className="w-4 h-4" aria-hidden="true" />
        </span>
      );
    }
    return (
      <img
        src={safeUrl}
        alt={alt || media.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-10 h-10 rounded-md border border-slate-200 ${
          kind === "signature" ? "bg-white object-contain p-0.5" : "object-cover"
        }`}
      />
    );
  }

  if (kind === "audio" || kind === "video") {
    if (!safeUrl) return <span className="text-slate-400">—</span>;
    if (!activated) {
      return (
        <button
          type="button"
          onClick={() => setActivated(true)}
          aria-label={isAr ? `تشغيل ${media.name}` : `Play ${media.name}`}
          className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 sk-text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap"
        >
          {kind === "video" ? <Film className="w-3.5 h-3.5 text-sky-600" /> : <Volume2 className="w-3.5 h-3.5 text-sky-600" />}
          <Play className="w-3 h-3" aria-hidden="true" />
          {media.duration ? <span className="font-mono tabular-nums">{skFormatDuration(media.duration)}</span> : null}
        </button>
      );
    }
    return (
      <div className="inline-flex items-center gap-1.5 max-w-[220px]">
        {kind === "audio" ? (
          <audio src={safeUrl} controls autoPlay preload="none" className="h-9 max-w-[180px]" />
        ) : (
          <video src={safeUrl} controls autoPlay preload="none" className="w-40 max-h-24 rounded bg-black" />
        )}
        <button
          type="button"
          onClick={() => setActivated(false)}
          aria-label={isAr ? "إغلاق المشغل" : "Close player"}
          className="sk-focus-ring p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100"
        >
          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 sk-text-xs text-slate-800 dark:text-slate-100 min-w-0 max-w-[200px]">
      <FileText className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
      <span className="truncate">{media.name}</span>
      {media.size > 0 && (
        <span className="font-mono text-slate-500 tabular-nums shrink-0">
          ({skFormatBytes(media.size)})
        </span>
      )}
    </span>
  );
};
