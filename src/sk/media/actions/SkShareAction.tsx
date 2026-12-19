/** Web Share API action button with canShare validation, file-size check, fallback download/copy, and silent AbortError. */
import React, { useCallback, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Download, Share2 } from "lucide-react";
import { skCopyText } from "./SkCopyAction";
import type { SkMediaActionBaseProps, SkSharePayload } from "./types";

const IOS_SAFE_SHARE_MAX_BYTES = 10 * 1024 * 1024; // ~10MB limit often rejected silently by iOS Safari

export interface SkShareActionProps extends SkMediaActionBaseProps {
  data: SkSharePayload;
  /** Optional download URL used as fallback when sharing files is unsupported. */
  fallbackDownloadUrl?: string;
  fallbackFileName?: string;
}

function triggerFileDownload(file: File | null, url?: string, fileName?: string): boolean {
  if (typeof document === "undefined") return false;
  const href = file && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : url;
  if (!href) return false;
  const a = document.createElement("a");
  a.href = href;
  a.download = fileName || file?.name || "download";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (file && typeof URL.revokeObjectURL === "function") {
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  return true;
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  return (err as { name?: string }).name === "AbortError";
}

function checkFileShareSafety(files: File[] | undefined): { safe: boolean; reason?: string } {
  if (!files || files.length === 0) return { safe: true };
  let total = 0;
  for (const file of files) {
    if (!file.type) return { safe: false, reason: "missing_mime" };
    total += file.size;
  }
  if (total > IOS_SAFE_SHARE_MAX_BYTES) {
    return { safe: false, reason: "too_large" };
  }
  return { safe: true };
}

export const SkShareAction: React.FC<SkShareActionProps> = ({
  data,
  fallbackDownloadUrl,
  fallbackFileName,
  disabled = false,
  isAr = true,
  label,
  compact = true,
  className = "",
  onResult,
}) => {
  const t = useTranslate();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<"ok" | "warn">("ok");

  const runFallback = useCallback(async () => {
    const firstFile = data.files?.[0] ?? null;
    if (firstFile || fallbackDownloadUrl) {
      const downloaded = triggerFileDownload(firstFile, fallbackDownloadUrl, fallbackFileName);
      if (downloaded) {
        const msg = t(
          "sk.actions.shareFallbackDownload",
          undefined,
          isAr ? "تم تنزيل الملف كبديل للمشاركة" : "Downloaded file as share fallback"
        );
        setStatusTone("ok");
        setStatusMsg(msg);
        onResult?.({ ok: true, action: "share", method: "download", message: msg });
        return;
      }
    }

    const fallbackText = data.url || data.text || data.title || "";
    if (fallbackText) {
      const copied = await skCopyText(fallbackText);
      const msg = copied.ok
        ? t("sk.actions.shareFallbackCopy", undefined, isAr ? "تم نسخ الرابط للمشاركة" : "Link copied for sharing")
        : t("sk.actions.shareUnavailable", undefined, isAr ? "المشاركة غير مدعومة في هذا المتصفح" : "Sharing is not supported in this browser");
      setStatusTone(copied.ok ? "ok" : "warn");
      setStatusMsg(msg);
      onResult?.({ ok: copied.ok, action: "share", method: copied.ok ? "copy" : "unsupported", message: msg });
      return;
    }

    const msg = t(
      "sk.actions.shareUnavailable",
      undefined,
      isAr ? "المشاركة غير مدعومة" : "Sharing unavailable"
    );
    setStatusTone("warn");
    setStatusMsg(msg);
    onResult?.({ ok: false, action: "share", method: "unsupported", message: msg });
  }, [data, fallbackDownloadUrl, fallbackFileName, isAr, onResult, t]);

  const handleClick = useCallback(async () => {
    if (disabled) return;
    setStatusMsg(null);

    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    const hasShare = Boolean(nav && typeof nav.share === "function");
    const hasCanShare = Boolean(nav && "canShare" in nav && typeof nav.canShare === "function");

    const fileSafety = checkFileShareSafety(data.files);
    const sharePayload: ShareData = {
      ...(data.title ? { title: data.title } : {}),
      ...(data.text ? { text: data.text } : {}),
      ...(data.url ? { url: data.url } : {}),
      ...(data.files && data.files.length > 0 && fileSafety.safe ? { files: data.files } : {}),
    };

    if (data.files && data.files.length > 0 && !fileSafety.safe) {
      await runFallback();
      return;
    }

    if (!hasShare) {
      await runFallback();
      return;
    }

    if (hasCanShare) {
      let canShare = false;
      try {
        canShare = Boolean(nav!.canShare!(sharePayload));
      } catch {
        canShare = false;
      }
      if (!canShare) {
        await runFallback();
        return;
      }
    } else if (sharePayload.files && sharePayload.files.length > 0) {
      await runFallback();
      return;
    }

    try {
      await nav!.share!(sharePayload);
      const msg = t("sk.actions.shared", undefined, isAr ? "تمت المشاركة" : "Shared");
      setStatusTone("ok");
      setStatusMsg(msg);
      onResult?.({ ok: true, action: "share", method: "web-share", message: msg });
    } catch (err) {
      if (isAbortError(err)) {
        // User cancelled share sheet — handle silently, do not treat as an error.
        onResult?.({ ok: false, action: "share", method: "web-share", cancelled: true });
        return;
      }
      await runFallback();
    }
  }, [data, disabled, isAr, onResult, runFallback, t]);

  const ariaLabel = label ?? t("sk.actions.share", undefined, isAr ? "مشاركة" : "Share");
  const hasFileOnly = Boolean((data.files && data.files.length > 0) || fallbackDownloadUrl);

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => void handleClick()}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 sk-text-xs font-medium disabled:opacity-50 ${className}`}
      >
        {typeof navigator !== "undefined" && typeof navigator.share === "function" ? (
          <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : hasFileOnly ? (
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        {!compact && <span>{ariaLabel}</span>}
      </button>

      {statusMsg && (
        <span
          role="status"
          className={`sk-text-xs ${
            statusTone === "ok"
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-amber-700 dark:text-amber-300"
          }`}
        >
          {statusMsg}
        </span>
      )}
    </span>
  );
};
