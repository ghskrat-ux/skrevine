/** Copy action button using navigator.clipboard with execCommand/manual-select fallback. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { AlertCircle, Check, Copy } from "lucide-react";
import type { SkMediaActionBaseProps } from "./types";

export interface SkCopyActionProps extends SkMediaActionBaseProps {
  value: string | number | Record<string, unknown> | null | undefined;
  /** Optional custom formatter when copying a row object. */
  formatValue?: (val: SkCopyActionProps["value"]) => string;
  /** Optional feedback duration in ms. Default 2000ms. */
  resetDelayMs?: number;
}

function serializeCopyValue(
  value: SkCopyActionProps["value"],
  formatValue?: SkCopyActionProps["formatValue"]
): string {
  if (formatValue) return formatValue(value).trim();
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}

export async function skCopyText(
  text: string
): Promise<{ ok: boolean; method: "clipboard" | "execCommand" | "manual" | "empty" }> {
  const clean = typeof text === "string" ? text : "";
  if (!clean) return { ok: false, method: "empty" };

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(clean);
      return { ok: true, method: "clipboard" };
    } catch {
      // Fall through to legacy textarea selection fallback.
    }
  }

  if (typeof document !== "undefined" && document.body) {
    const textarea = document.createElement("textarea");
    textarea.value = clean;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.insetInlineStart = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, clean.length);
    try {
      const copied =
        typeof document.execCommand === "function" ? document.execCommand("copy") : false;
      document.body.removeChild(textarea);
      return copied ? { ok: true, method: "execCommand" } : { ok: false, method: "manual" };
    } catch {
      document.body.removeChild(textarea);
      return { ok: false, method: "manual" };
    }
  }

  return { ok: false, method: "manual" };
}

export const SkCopyAction: React.FC<SkCopyActionProps> = ({
  value,
  formatValue,
  resetDelayMs = 2000,
  disabled = false,
  isAr = true,
  label,
  compact = true,
  className = "",
  onResult,
}) => {
  const t = useTranslate();
  const [status, setStatus] = useState<"idle" | "copied" | "failed" | "manual">("idle");
  const timerRef = useRef<number | null>(null);
  const manualRef = useRef<HTMLInputElement | null>(null);

  const text = useMemo(() => serializeCopyValue(value, formatValue), [formatValue, value]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const scheduleReset = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus("idle"), resetDelayMs);
  }, [resetDelayMs]);

  const handleCopy = useCallback(async () => {
    if (disabled || !text) return;
    const res = await skCopyText(text);
    if (res.ok) {
      setStatus("copied");
      onResult?.({
        ok: true,
        action: "copy",
        method: res.method,
        message: isAr ? "تم النسخ" : "Copied",
      });
      scheduleReset();
      return;
    }

    if (res.method === "manual") {
      setStatus("manual");
      window.setTimeout(() => manualRef.current?.select(), 20);
      onResult?.({
        ok: false,
        action: "copy",
        method: "manual",
        message: isAr ? "حدّد النص وانسخه يدوياً" : "Select text and copy manually",
      });
      return;
    }

    setStatus("failed");
    onResult?.({
      ok: false,
      action: "copy",
      method: res.method,
      message: isAr ? "تعذّر النسخ" : "Copy failed",
    });
    scheduleReset();
  }, [disabled, isAr, onResult, scheduleReset, text]);

  const ariaLabel =
    label ??
    (status === "copied"
      ? t("sk.actions.copied", undefined, isAr ? "تم النسخ" : "Copied")
      : t("sk.actions.copy", undefined, isAr ? "نسخ" : "Copy"));

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={disabled || !text}
        onClick={() => void handleCopy()}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 sk-text-xs font-medium disabled:opacity-50 ${className}`}
      >
        {status === "copied" ? (
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
        ) : status === "failed" || status === "manual" ? (
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
        ) : (
          <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        {!compact && <span>{ariaLabel}</span>}
      </button>

      {status === "copied" && (
        <span role="status" className="sk-text-xs text-emerald-700 dark:text-emerald-300">
          {t("sk.actions.copied", undefined, isAr ? "تم النسخ" : "Copied")}
        </span>
      )}

      {status === "failed" && (
        <span role="alert" className="sk-text-xs text-rose-700 dark:text-rose-300">
          {t("sk.actions.copyFailed", undefined, isAr ? "تعذّر النسخ" : "Copy failed")}
        </span>
      )}

      {status === "manual" && (
        <span className="inline-flex items-center gap-1.5">
          <input
            ref={manualRef}
            type="text"
            readOnly
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={t("sk.actions.manualCopyInput", undefined, isAr ? "نص للنسخ اليدوي" : "Text for manual copy")}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-slate-900 dark:text-slate-100 sk-text-xs w-44"
          />
          <button
            type="button"
            onClick={() => setStatus("idle")}
            className="sk-touch-target sk-focus-ring min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 sk-text-xs"
          >
            {t("sk.media.close", undefined, isAr ? "إغلاق" : "Close")}
          </button>
        </span>
      )}
    </span>
  );
};
