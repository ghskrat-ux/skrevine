/** Accessible media error banner with optional retry/dismiss actions. */
import React from "react";
import { AlertCircle, RotateCcw, X } from "lucide-react";
import { useTranslate } from "@refinedev/core";
import type { SkMediaError } from "../types";

export interface SkMediaErrorProps {
  error: SkMediaError | string | null | undefined;
  onRetry?: () => void;
  onDismiss?: () => void;
  isAr?: boolean;
}

export const SkMediaErrorBanner: React.FC<SkMediaErrorProps> = ({
  error,
  onRetry,
  onDismiss,
  isAr = true,
}) => {
  const t = useTranslate();
  if (!error) return null;

  const message = typeof error === "string" ? error : error.message;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 sk-text-xs"
    >
      <span className="inline-flex items-start gap-2 min-w-0 flex-1">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-300" aria-hidden="true" />
        <span className="break-words">{message}</span>
      </span>

      <span className="inline-flex items-center gap-1 shrink-0">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            aria-label={t("sk.media.retry", undefined, isAr ? "إعادة المحاولة" : "Retry")}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-md border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-200 hover:bg-rose-100 sk-text-xs font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t("sk.media.retry", undefined, isAr ? "إعادة المحاولة" : "Retry")}</span>
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("sk.media.dismiss", undefined, isAr ? "إغلاق التنبيه" : "Dismiss error")}
            className="sk-touch-target sk-focus-ring inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-md text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </span>
    </div>
  );
};
