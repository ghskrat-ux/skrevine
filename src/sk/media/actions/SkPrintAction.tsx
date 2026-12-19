/** Print action button using native window.print() and sk/media/actions/print.css. */
import React, { useCallback } from "react";
import { useTranslate } from "@refinedev/core";
import { Printer } from "lucide-react";
import "./print.css";
import type { SkMediaActionBaseProps } from "./types";

export interface SkPrintActionProps extends SkMediaActionBaseProps {
  /** Optional callback run right before window.print() (e.g. prepare state). */
  onBeforePrint?: () => void | Promise<void>;
  /** Optional callback run after window.print() returns. */
  onAfterPrint?: () => void;
  /** Optional document title applied during printing and restored afterward. */
  documentTitle?: string;
}

export const SkPrintAction: React.FC<SkPrintActionProps> = ({
  onBeforePrint,
  onAfterPrint,
  documentTitle,
  disabled = false,
  isAr = true,
  label,
  compact = false,
  className = "",
  onResult,
}) => {
  const t = useTranslate();
  const canPrint = typeof window !== "undefined" && typeof window.print === "function";

  const handlePrint = useCallback(async () => {
    if (disabled) return;
    if (!canPrint) {
      const msg = t(
        "sk.actions.printUnavailable",
        undefined,
        isAr ? "الطباعة غير متاحة في هذا المتصفح" : "Printing is not supported in this browser"
      );
      onResult?.({ ok: false, action: "print", method: "unsupported", message: msg });
      return;
    }

    const prevTitle = typeof document !== "undefined" ? document.title : "";
    try {
      await onBeforePrint?.();
      if (documentTitle && typeof document !== "undefined") {
        document.title = documentTitle;
      }
      window.print();
      onResult?.({ ok: true, action: "print", method: "window.print" });
    } catch (err) {
      onResult?.({
        ok: false,
        action: "print",
        method: "window.print",
        message: isAr ? "تعذّر تشغيل الطباعة" : "Failed to print",
        error: err,
      });
    } finally {
      if (documentTitle && typeof document !== "undefined") {
        document.title = prevTitle;
      }
      onAfterPrint?.();
    }
  }, [canPrint, disabled, documentTitle, isAr, onAfterPrint, onBeforePrint, onResult, t]);

  const ariaLabel = label ?? t("sk.actions.print", undefined, isAr ? "طباعة" : "Print");

  return (
    <button
      type="button"
      disabled={disabled || !canPrint}
      onClick={() => void handlePrint()}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`sk-no-print sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 sk-text-xs font-medium disabled:opacity-50 ${className}`}
    >
      <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
      {!compact && <span>{ariaLabel}</span>}
    </button>
  );
};

export interface SkPrintHeaderProps {
  title: string;
  subtitle?: string;
  meta?: string;
}

export const SkPrintHeader: React.FC<SkPrintHeaderProps> = ({ title, subtitle, meta }) => (
  <header className="sk-print-only sk-print-header">
    <div>
      <h1 className="sk-text-lg font-bold">{title}</h1>
      {subtitle && <p className="sk-text-xs">{subtitle}</p>}
    </div>
    {meta && <span className="sk-text-xs">{meta}</span>}
  </header>
);

export interface SkPrintFooterProps {
  left?: string;
  right?: string;
}

export const SkPrintFooter: React.FC<SkPrintFooterProps> = ({ left, right }) => (
  <footer className="sk-print-only sk-print-footer">
    <span>{left ?? ""}</span>
    <span>{right ?? ""}</span>
  </footer>
);
