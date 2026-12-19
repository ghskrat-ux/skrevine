/** Fullscreen camera/scanner modal sheet with safe-area padding and >=44px close target. */
import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslate } from "@refinedev/core";
import { X } from "lucide-react";

export interface SkCameraSheetProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  isAr?: boolean;
}

export const SkCameraSheet: React.FC<SkCameraSheetProps> = ({
  isOpen,
  title,
  onClose,
  children,
  footer,
  isAr = true,
}) => {
  const t = useTranslate();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sheet = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="sk-modal-backdrop sk-modal-backdrop--fullscreen z-[70]"
    >
      <div className="sk-modal-panel sk-modal-panel--fullscreen bg-slate-950 text-white">
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-900">
          <h3 className="sk-text-base font-bold text-white truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("sk.media.close", undefined, isAr ? "إغلاق" : "Close")}
            className="sk-touch-target sk-focus-ring inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="sk-modal-body flex-1 flex flex-col items-center justify-center p-4 overflow-y-auto min-h-0">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 px-4 py-3 border-t border-slate-800 bg-slate-900 flex flex-wrap items-center justify-center gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" && document.body
    ? createPortal(sheet, document.body)
    : sheet;
};
