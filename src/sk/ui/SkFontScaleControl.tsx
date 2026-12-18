/** Accessible header control for user-selected font scaling (--sk-font-scale). */
import React, { useEffect, useId, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Check, ChevronDown, Type, X } from "lucide-react";
import { skUseFontScale, type SkFontScaleKey } from "./skUseFontScale";

export interface SkFontScaleControlProps {
  className?: string;
}

const KEY_FALLBACK: Record<SkFontScaleKey, string> = {
  small: "Small",
  normal: "Normal",
  large: "Large",
  xlarge: "Extra Large",
};

export const SkFontScaleControl: React.FC<SkFontScaleControlProps> = ({ className = "" }) => {
  const t = useTranslate();
  const { state, actions } = skUseFontScale();
  const [open, setOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (hostRef.current && !hostRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const controlLabel = t("sk.fontScale.label", "Font Size");
  const closeLabel = t("sk.fontScale.close", "Close");
  const activeOptionLabel = t(
    `sk.fontScale.${state.scaleKey}`,
    KEY_FALLBACK[state.scaleKey]
  );
  const activePercent = `${Math.round(state.scale * 100)}%`;

  return (
    <div ref={hostRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${controlLabel}: ${activeOptionLabel} (${activePercent})`}
        title={controlLabel}
        className="sk-touch-target sk-focus-ring sk-toolbar-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[44px] min-w-[44px] sk-text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        <Type className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{activeOptionLabel}</span>
        <span className="tabular-nums text-slate-500">{activePercent}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:inline" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={controlLabel}
          className="sk-toolbar-menu absolute end-0 mt-1.5 z-50 min-w-[200px] rounded-lg border border-slate-200 bg-white shadow-lg p-1.5 space-y-0.5"
        >
          <div className="sk-mobile-menu-header">
            <span className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
              {controlLabel}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={closeLabel}
              className="sk-touch-target sk-focus-ring inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {state.options.map((opt) => {
            const isActive = opt.value === state.scale;
            const optLabel = t(`sk.fontScale.${opt.key}`, KEY_FALLBACK[opt.key]);
            const pct = `${Math.round(opt.value * 100)}%`;
            return (
              <button
                key={opt.key}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                data-scale={opt.value}
                onClick={() => {
                  actions.setScale(opt.value);
                  setOpen(false);
                }}
                className={`sk-touch-target sk-focus-ring w-full flex items-center justify-between gap-3 px-3 py-2 min-h-[44px] rounded-md sk-text-xs text-start transition-colors ${
                  isActive
                    ? "bg-sky-50 text-sky-900 font-semibold border border-sky-200"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="truncate">{optLabel}</span>
                  <span className="tabular-nums text-slate-500">({pct})</span>
                </span>
                {isActive && <Check className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
