/** Column filter row, individual filter input, and compact filter panel components. */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, Filter, RotateCcw, X } from "lucide-react";
import type { SkColumnFilterConfig, SkFilterOperator, SkUseFiltersReturn } from "../../core/types";
import { getAllowedOperatorsForType, getDefaultOperatorForType } from "./skUseFilters";

export interface SkColumnDescriptor {
  key: string;
  label?: string;
  align?: "start" | "end";
}

interface SkColumnFilterRowProps {
  columns: SkColumnDescriptor[];
  skFilters: SkUseFiltersReturn;
  isCompact?: boolean;
  isAr?: boolean;
  enabled?: boolean;
}

interface SkCompactFilterPanelProps {
  columns: SkColumnDescriptor[];
  skFilters: SkUseFiltersReturn;
  isAr?: boolean;
  enabled?: boolean;
  bottomSheet?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

const OPERATOR_LABELS: Record<SkFilterOperator, { ar: string; en: string }> = {
  contains: { ar: "يشبه", en: "Like" },
  eq: { ar: "يساوي", en: "=" },
  ne: { ar: "لا يساوي", en: "!=" },
  gt: { ar: "أكبر من", en: ">" },
  gte: { ar: "≥", en: ">=" },
  lt: { ar: "أصغر من", en: "<" },
  lte: { ar: "≤", en: "<=" },
  between: { ar: "بين", en: "Between" },
  in: { ar: "ضمن", en: "In" },
};

interface CellInputProps {
  field: string;
  config: SkColumnFilterConfig;
  skFilters: SkUseFiltersReturn;
  isAr: boolean;
}

const MultiSelectFilterBox: React.FC<CellInputProps> = ({ field, config, skFilters, isAr }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const state = skFilters.getColumnState(field);
  const selected = Array.isArray(state?.value) ? (state.value as string[]) : [];
  const options = config.options ?? [];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleVal = (val: string) => {
    const next = selected.includes(val)
      ? selected.filter((item) => item !== val)
      : [...selected, val];
    skFilters.setColumnFilter(field, next, "in");
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md text-slate-700 hover:border-slate-300 transition-colors whitespace-nowrap"
      >
        <span className="truncate">
          {selected.length === 0
            ? isAr
              ? "اختيار متعدد..."
              : "Multi-select..."
            : isAr
            ? `${selected.length} محدد`
            : `${selected.length} selected`}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 min-w-0 w-full max-w-full bg-white border border-slate-200 rounded-lg shadow-sm p-1.5 space-y-0.5">
          {options.map((opt) => {
            const checked = selected.includes(opt.value);
            return (
              <label
                key={opt.value}
                className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-50 cursor-pointer sk-text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleVal(opt.value)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-0"
                />
                <span className="truncate">{isAr ? opt.label : opt.labelEn ?? opt.label}</span>
              </label>
            );
          })}
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => skFilters.clearColumnFilter(field)}
              className="w-full mt-1 pt-1 border-t border-slate-100 sk-text-xs text-slate-500 hover:text-rose-600 text-center"
            >
              {isAr ? "مسح التحديد" : "Clear"}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const SkColumnFilterInput: React.FC<CellInputProps> = ({
  field,
  config,
  skFilters,
  isAr,
}) => {
  const state = skFilters.getColumnState(field);
  const currentOperator = state?.operator ?? config.operator ?? getDefaultOperatorForType(config.type);
  const baseOps = getAllowedOperatorsForType(config.type);
  const allowedOperators = config.allowedOperators
    ? baseOps.filter((op) => config.allowedOperators!.includes(op))
    : baseOps;
  const showOperatorSelect =
    config.allowOperatorSwitch !== false && allowedOperators.length > 1;

  const hasValue = state !== undefined && state.value !== "" && state.value !== undefined;

  if (config.type === "multiSelect") {
    return <MultiSelectFilterBox field={field} config={config} skFilters={skFilters} isAr={isAr} />;
  }

  if (config.type === "select") {
    const val = typeof state?.value === "string" ? state.value : "";
    return (
      <select
        value={val}
        onChange={(e) => skFilters.setColumnFilter(field, e.target.value, currentOperator)}
        className="w-full px-2 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-sky-500"
      >
        <option value="">{isAr ? "الكل" : "All"}</option>
        {(config.options ?? []).map((opt) => (
          <option key={opt.value} value={opt.value}>
            {isAr ? opt.label : opt.labelEn ?? opt.label}
          </option>
        ))}
      </select>
    );
  }

  if (config.type === "boolean") {
    const val = state?.value === undefined ? "" : String(state.value);
    return (
      <select
        value={val}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") {
            skFilters.clearColumnFilter(field);
          } else {
            skFilters.setColumnFilter(field, raw === "true", "eq");
          }
        }}
        className="w-full px-2 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-sky-500"
      >
        <option value="">{isAr ? "الكل" : "All"}</option>
        <option value="true">{isAr ? "نعم" : "Yes"}</option>
        <option value="false">{isAr ? "لا" : "No"}</option>
      </select>
    );
  }

  if (config.type === "numberRange" || config.type === "dateRange") {
    const arr = Array.isArray(state?.value) ? (state.value as [string, string]) : ["", ""];
    const inputType = config.type === "dateRange" ? "date" : "number";
    return (
      <div className="flex items-center gap-1 w-full min-w-0">
        <input
          type={inputType}
          value={arr[0] ?? ""}
          placeholder={isAr ? "من" : "Min"}
          onChange={(e) => skFilters.setColumnFilter(field, [e.target.value, arr[1] ?? ""], "between")}
          className="w-1/2 px-2 py-1.5 sk-text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-500"
        />
        <input
          type={inputType}
          value={arr[1] ?? ""}
          placeholder={isAr ? "إلى" : "Max"}
          onChange={(e) => skFilters.setColumnFilter(field, [arr[0] ?? "", e.target.value], "between")}
          className="w-1/2 px-2 py-1.5 sk-text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-500"
        />
      </div>
    );
  }

  const inputType = config.type === "number" ? "number" : config.type === "date" ? "date" : "text";
  const strValue = state?.value === undefined || state?.value === null ? "" : String(state.value);

  return (
    <div className="flex items-center gap-1 w-full min-w-0">
      {showOperatorSelect && (
        <select
          value={currentOperator}
          onChange={(e) => skFilters.setColumnOperator(field, e.target.value as SkFilterOperator)}
          aria-label={isAr ? "نوع المطابقة" : "Operator"}
          className="px-1.5 py-1.5 sk-text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-600 focus:outline-none focus:border-sky-500 shrink-0"
        >
          {allowedOperators.map((op) => (
            <option key={op} value={op}>
              {isAr ? OPERATOR_LABELS[op].ar : OPERATOR_LABELS[op].en}
            </option>
          ))}
        </select>
      )}
      <div className="relative flex-1 min-w-0">
        <input
          type={inputType}
          value={strValue}
          onChange={(e) => skFilters.setColumnFilter(field, e.target.value, currentOperator)}
          placeholder={
            config.placeholder ??
            (config.type === "number" ? (isAr ? "رقم..." : "Num...") : isAr ? "تصفية..." : "Filter...")
          }
          className={`w-full px-2 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-500 ${
            inputType === "number" || inputType === "date" ? "font-mono tabular-nums" : ""
          } ${hasValue ? "pe-6" : ""}`}
        />
        {hasValue && (
          <button
            type="button"
            onClick={() => skFilters.clearColumnFilter(field)}
            aria-label={isAr ? "مسح الفلتر" : "Clear filter"}
            className="sk-inline-btn absolute top-1/2 -translate-y-1/2 end-1.5 p-0.5 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};

export const SkCompactFilterPanel: React.FC<SkCompactFilterPanelProps> = ({
  columns,
  skFilters,
  isAr = true,
  enabled = true,
  bottomSheet = false,
  isOpen: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === "function" ? next(open) : next;
    if (controlledOpen === undefined) setInternalOpen(resolved);
    onOpenChange?.(resolved);
  };

  useEffect(() => {
    if (!bottomSheet || !open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  if (!enabled) return null;
  const filterableColumns = columns.filter((col) => skFilters.hasColumnFilter(col.key));
  if (filterableColumns.length === 0) return null;

  const filterInputsGrid = (
    <div className="grid grid-cols-1 gap-3">
      {filterableColumns.map((col) => {
        const config = skFilters.getColumnConfig(col.key);
        if (!config) return null;
        return (
          <div key={col.key} className="w-full space-y-1">
            <label className="block sk-text-xs font-semibold text-slate-700 dark:text-slate-200">
              {col.label ?? col.key}
            </label>
            <SkColumnFilterInput
              field={col.key}
              config={config}
              skFilters={skFilters}
              isAr={isAr}
            />
          </div>
        );
      })}
    </div>
  );

  const sheetPortal =
    bottomSheet && open ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "تصفية السجلات" : "Filter records"}
        className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/50"
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div className="sk-bottom-sheet bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 rounded-t-2xl shadow-2xl max-h-[82dvh] flex flex-col w-full">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-sky-600" />
              <span className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
                {isAr ? "تصفية" : "Filters"}
                {skFilters.activeCount > 0 ? ` (${skFilters.activeCount})` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {skFilters.activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => skFilters.clearAllFilters()}
                  className="sk-inline-btn sk-focus-ring inline-flex items-center gap-1 px-2 py-1 sk-text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? "مسح الكل" : "Clear all"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isAr ? "إغلاق" : "Close"}
                className="sk-touch-target sk-focus-ring inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="sk-modal-body overflow-y-auto px-4 py-3 flex-1">{filterInputsGrid}</div>

          <div className="shrink-0 px-4 pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="sk-touch-target sk-focus-ring w-full sm:w-auto px-4 py-2 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold hover:bg-sky-700"
            >
              {isAr ? "تم" : "Done"}
            </button>
          </div>
        </div>
      </div>
    ) : null;

  if (bottomSheet && hideTrigger) {
    return sheetPortal && typeof document !== "undefined" && document.body
      ? createPortal(sheetPortal, document.body)
      : sheetPortal;
  }

  return (
    <div className="sk-filter-host border-b border-slate-200 bg-slate-50 px-2 py-2 space-y-2">
      {!hideTrigger && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 px-3 py-1.5 sk-text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Filter className="w-3.5 h-3.5 text-sky-600" />
            <span>
              {isAr ? "تصفية" : "Filters"}
              {skFilters.activeCount > 0 ? ` (${skFilters.activeCount})` : ""}
            </span>
            {open ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {skFilters.activeCount > 0 && (
            <button
              type="button"
              onClick={() => skFilters.clearAllFilters()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 sk-text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-md whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? "مسح الكل" : "Clear all"}</span>
            </button>
          )}
        </div>
      )}

      {!bottomSheet && open && (
        <div className="pt-2 border-t border-slate-200">{filterInputsGrid}</div>
      )}

      {sheetPortal &&
        (typeof document !== "undefined" && document.body
          ? createPortal(sheetPortal, document.body)
          : sheetPortal)}
    </div>
  );
};

export const SkColumnFilterRow: React.FC<SkColumnFilterRowProps> = ({
  columns,
  skFilters,
  isCompact = false,
  isAr = true,
  enabled = true,
}) => {
  if (!enabled || isCompact) return null;

  const hasAnyColumnFilter = columns.some((c) => skFilters.hasColumnFilter(c.key));
  if (!hasAnyColumnFilter) return null;

  return (
    <tr className="border-b border-slate-200 bg-slate-50/70">
      {columns.map((col) => {
        const config = skFilters.getColumnConfig(col.key);
        return (
          <th key={col.key} className="py-2 px-3 align-top font-normal">
            {config ? (
              <SkColumnFilterInput
                field={col.key}
                config={config}
                skFilters={skFilters}
                isAr={isAr}
              />
            ) : null}
          </th>
        );
      })}
    </tr>
  );
};
