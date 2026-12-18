/** Global search input UI supporting expandable icon mode on narrow containers. */
import React, { useEffect, useRef, useState } from "react";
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

  if (compact && !expanded && !value) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label={isAr ? "فتح البحث" : "Open search"}
        title={isAr ? "بحث" : "Search"}
        className="sk-touch-target sk-focus-ring sk-toolbar-btn inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
      >
        <Search className="w-4 h-4 shrink-0" />
      </button>
    );
  }

  return (
    <div
      className={`relative min-w-0 ${
        compact ? "w-44 sm:w-56" : "w-48 md:w-60 lg:w-72"
      }`}
    >
      <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && compact) {
            setExpanded(false);
          }
        }}
        placeholder={isAr ? "بحث عام..." : "Search..."}
        aria-label={isAr ? "بحث عام في الجدول" : "Global table search"}
        className="sk-focus-ring w-full ps-8 pe-7 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
      />
      {(value || compact) && (
        <button
          type="button"
          onClick={() => {
            if (value) onClear();
            if (compact) setExpanded(false);
          }}
          aria-label={isAr ? "مسح أو إغلاق البحث" : "Clear or close search"}
          className="sk-inline-btn sk-focus-ring p-0.5 absolute top-1/2 -translate-y-1/2 end-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
