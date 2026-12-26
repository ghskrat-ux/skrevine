/** Accessible generic SearchBox combobox with /api/suggest/:table dropdown, Arabic match highlight, and keyboard navigation. */
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { TABLE_REGISTRY, resolveTableName, type SuggestItem } from "../../shared/tableRegistry";
import { API_URL } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";
import { renderHighlightedText } from "./highlightMatch";

export interface SearchBoxProps {
  table: string;
  value: string;
  onChange: (value: string) => void;
  onSelectSuggestion?: (item: SuggestItem) => void;
  placeholder?: string;
  limit?: number;
  debounceMs?: number;
  isAr?: boolean;
  className?: string;
}

export const SearchBox: React.FC<SearchBoxProps> = ({
  table,
  value,
  onChange,
  onSelectSuggestion,
  placeholder,
  limit = 6,
  debounceMs = 200,
  isAr = true,
  className = "",
}) => {
  const canonical = resolveTableName(table);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SuggestItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);

  const fetchSuggestions = useCallback(
    async (queryText: string, signal: AbortSignal) => {
      const trimmed = queryText.trim();
      if (!trimmed) {
        setItems([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const sp = new URLSearchParams({ q: trimmed, limit: String(limit) });
        const res = await fetch(`${API_URL}/suggest/${encodeURIComponent(canonical)}?${sp.toString()}`, {
          headers: getAuthHeaders(),
          signal,
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok && Array.isArray(json.data)) {
          setItems(json.data as SuggestItem[]);
          setActiveIndex(-1);
        } else {
          setItems([]);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setItems([]);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [canonical, limit],
  );

  useEffect(() => {
    if (!focused || !value.trim()) {
      setItems([]);
      setOpen(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchSuggestions(value, controller.signal);
      setOpen(true);
    }, debounceMs);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, focused, debounceMs, fetchSuggestions]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const handleSelect = useCallback(
    (item: SuggestItem) => {
      onChange(item.match || item.title);
      setOpen(false);
      setActiveIndex(-1);
      onSelectSuggestion?.(item);
    },
    [onChange, onSelectSuggestion],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || items.length === 0) {
      if (e.key === "ArrowDown" && items.length > 0) {
        e.preventDefault();
        setOpen(true);
        setActiveIndex(0);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && items[activeIndex]) {
      e.preventDefault();
      handleSelect(items[activeIndex]);
    }
  };

  const defaultPlaceholder =
    placeholder ??
    (canonical === "unified"
      ? isAr
        ? "ابحث في جميع الجداول..."
        : "Search across all tables..."
      : isAr
        ? "ابحث..."
        : "Search...");

  const activeOptionId = open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className={`relative flex-1 min-w-[180px] ${className}`}>
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-slate-400 pointer-events-none absolute start-3"
          aria-hidden="true"
        />
        <input
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && (items.length > 0 || loading)}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-label={defaultPlaceholder}
          value={value}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setFocused(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={defaultPlaceholder}
          className="sk-touch-target sk-focus-ring w-full min-h-[44px] ps-9 pe-9 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 sk-text-sm"
        />
        {loading ? (
          <Loader2 className="w-4 h-4 text-slate-400 animate-spin absolute end-3 pointer-events-none" aria-hidden="true" />
        ) : value ? (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setItems([]);
              setOpen(false);
            }}
            aria-label={isAr ? "مسح البحث" : "Clear search"}
            className="sk-touch-target absolute end-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {open && value.trim().length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-40 mt-1 w-full max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-lg py-1"
        >
          {loading && items.length === 0 && (
            <li className="px-3 py-2.5 sk-text-xs text-slate-600 dark:text-slate-300">
              {isAr ? "جاري جلب الاقتراحات..." : "Loading suggestions..."}
            </li>
          )}
          {!loading && items.length === 0 && (
            <li className="px-3 py-2.5 sk-text-xs text-slate-600 dark:text-slate-300">
              {isAr ? "لا توجد اقتراحات مطابقة" : "No matching suggestions"}
            </li>
          )}
          {items.map((item, idx) => {
            const isSelected = idx === activeIndex;
            const tableLabel =
              canonical === "unified"
                ? isAr
                  ? TABLE_REGISTRY[item.table]?.label ?? item.table
                  : TABLE_REGISTRY[item.table]?.labelEn ?? item.table
                : null;
            return (
              <li
                key={`${item.table}-${item.id}`}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(item);
                }}
                className={`px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? "bg-sky-50 dark:bg-sky-950/60 text-sky-950 dark:text-sky-100"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="sk-text-sm font-medium truncate">
                    {renderHighlightedText(item.title, value)}
                  </div>
                  {(item.subtitle || tableLabel) && (
                    <div className="sk-text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                      {tableLabel && (
                        <span className="font-semibold text-sky-700 dark:text-sky-400">{tableLabel}</span>
                      )}
                      {tableLabel && item.subtitle && <span aria-hidden="true">·</span>}
                      {item.subtitle && <span>{renderHighlightedText(item.subtitle, value)}</span>}
                    </div>
                  )}
                </div>
                {item.badge && (
                  <span className="shrink-0 sk-text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {item.badge}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
