/** Global search input UI opening fullscreen search focus view on compact screens. */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";

export interface SkSearchInputProps {
  enabled?: boolean;
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  maxLength?: number;
  compact?: boolean;
  isAr?: boolean;
}

export const SkSearchInput: React.FC<SkSearchInputProps> = ({
  enabled = true,
  value,
  onChange,
  onClear,
  maxLength = 100,
  compact = false,
  isAr = true,
}) => {
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
    const fullscreenOverlay = (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "بحث عام في الجدول" : "Global table search"}
        className="sk-modal-backdrop sk-modal-backdrop--fullscreen"
      >
        <div className="sk-modal-panel sk-modal-panel--fullscreen bg-white dark:bg-slate-900">
          <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
            <span className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
              {isAr ? "بحث في الجدول" : "Search Table"}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label={isAr ? "إغلاق البحث" : "Close search"}
              className="sk-touch-target sk-focus-ring p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="sk-modal-body flex-1 p-4 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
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
                placeholder={isAr ? "اكتب كلمات البحث هنا..." : "Type search keywords..."}
                aria-label={isAr ? "بحث عام في الجدول" : "Global table search"}
                className="sk-focus-ring w-full ps-9 pe-9 py-2.5 sk-text-base bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
              {value && (
                <button
                  type="button"
                  onClick={onClear}
                  aria-label={isAr ? "مسح البحث" : "Clear search"}
                  className="sk-inline-btn sk-focus-ring p-1 absolute top-1/2 -translate-y-1/2 end-2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="shrink-0 p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-end gap-2">
            {value && (
              <button
                type="button"
                onClick={onClear}
                className="sk-touch-target sk-focus-ring px-4 py-2 rounded-lg border border-slate-300 bg-white sk-text-xs font-medium text-slate-700"
              >
                {isAr ? "مسح" : "Clear"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="sk-touch-target sk-focus-ring flex-1 sm:flex-none px-5 py-2 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold hover:bg-sky-700"
            >
              {isAr ? "عرض النتائج" : "Show Results"}
            </button>
          </div>
        </div>
      </div>
    );
    return typeof document !== "undefined" && document.body
      ? createPortal(fullscreenOverlay, document.body)
      : fullscreenOverlay;
  }

  return (
    <div className="relative min-w-0 w-48 md:w-60 lg:w-72">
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
};
