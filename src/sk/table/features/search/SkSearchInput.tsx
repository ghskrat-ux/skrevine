/** Global search input UI opening fullscreen search focus view on compact screens. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";
import { SkScanButton, type SkScanConfig, type SkScanTargetConfig } from "../../../media/targets";

export interface SkSearchInputProps {
  enabled?: boolean;
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  maxLength?: number;
  compact?: boolean;
  isAr?: boolean;
  enableScan?: boolean;
  scanConfig?: SkScanConfig;
  scanTarget?: SkScanTargetConfig;
}

export const SkSearchInput: React.FC<SkSearchInputProps> = ({
  enabled = true,
  value,
  onChange,
  onClear,
  maxLength = 100,
  compact = false,
  isAr = true,
  enableScan = false,
  scanConfig,
  scanTarget,
}) => {
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const showScan = Boolean(enableScan || scanConfig || scanTarget);
  const resolvedScanTarget = useMemo<SkScanTargetConfig | undefined>(() => {
    if (!showScan) return undefined;
    if (scanTarget) {
      return {
        ...scanTarget,
        targetRef: scanTarget.targetRef ?? inputRef,
        getCurrentValue: scanTarget.getCurrentValue ?? (() => value),
        onSetValue: scanTarget.onSetValue ?? ((next) => onChange(next)),
      };
    }
    return {
      type: "search",
      targetRef: inputRef,
      ...scanConfig,
      getCurrentValue: () => value,
      onSetValue: (next) => onChange(next),
    };
  }, [onChange, scanConfig, scanTarget, showScan, value]);

  useEffect(() => {
    if (!compact) setExpanded(false);
  }, [compact]);

  useEffect(() => {
    if (compact && expanded) {
      inputRef.current?.focus?.();
    }
  }, [compact, expanded]);

  if (!enabled) return null;

  if (compact && !expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label={isAr ? "فتح البحث" : "Open search"}
        title={isAr ? "بحث" : "Search"}
        className="sk-touch-target sk-focus-ring sk-toolbar-btn relative inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
      >
        <Search className="w-4 h-4 shrink-0" />
        {value && (
          <span className="w-2 h-2 rounded-full bg-sky-600 absolute top-1.5 end-1.5" />
        )}
      </button>
    );
  }

  if (compact && expanded) {
    const compactBarOverlay = (
      <div
        role="dialog"
        aria-modal="false"
        aria-label={isAr ? "بحث عام في الجدول" : "Global table search"}
        className="sk-modal-backdrop sk-modal-backdrop--fullscreen sk-search-overlay"
      >
        <div className="sk-modal-panel sk-modal-panel--fullscreen sk-search-overlay__panel">
          <div className="sk-search-overlay__row">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={value}
                maxLength={maxLength}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" || e.key === "Enter") {
                    e.preventDefault();
                    setExpanded(false);
                  }
                }}
                placeholder={isAr ? "بحث في الجدول..." : "Search table..."}
                aria-label={isAr ? "بحث عام في الجدول" : "Global table search"}
                className="sk-focus-ring w-full ps-8 pe-8 py-1.5 sk-text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
              {value && (
                <button
                  type="button"
                  onClick={onClear}
                  aria-label={isAr ? "مسح البحث" : "Clear search"}
                  className="sk-inline-btn sk-focus-ring p-1 absolute top-1/2 -translate-y-1/2 end-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {showScan && resolvedScanTarget && (
              <SkScanButton
                target={resolvedScanTarget}
                isAr={isAr}
                compact
                className="min-w-[40px] min-h-[40px]"
              />
            )}

            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label={isAr ? "إغلاق البحث" : "Close search"}
              className="sk-focus-ring shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
    return typeof document !== "undefined" && document.body
      ? createPortal(compactBarOverlay, document.body)
      : compactBarOverlay;
  }

  const inputBox = (
    <div className="relative min-w-0 flex-1 w-48 md:w-60 lg:w-72">
      <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={isAr ? "بحث عام..." : "Search..."}
        aria-label={isAr ? "بحث عام في الجدول" : "Global table search"}
        className="sk-focus-ring w-full ps-8 pe-7 py-1.5 sk-text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          aria-label={isAr ? "مسح البحث" : "Clear search"}
          className="sk-inline-btn sk-focus-ring p-0.5 absolute top-1/2 -translate-y-1/2 end-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  if (showScan && resolvedScanTarget) {
    return (
      <div className="flex items-center gap-1.5 min-w-0">
        {inputBox}
        <SkScanButton target={resolvedScanTarget} isAr={isAr} compact />
      </div>
    );
  }

  return inputBox;
};
