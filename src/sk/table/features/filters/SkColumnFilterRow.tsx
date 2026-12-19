/** Column filter row, individual filter input, and compact filter panel components. */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, Filter, RotateCcw, X } from "lucide-react";
import { SkScanButton, type SkScanConfig, type SkScanTargetConfig } from "../../../media/targets";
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
  const scanConfig: SkScanConfig | undefined =
    config.scan === true ? {} : config.scan && typeof config.scan === "object" ? config.scan : undefined;
  const scanTarget: SkScanTargetConfig | undefined = scanConfig
    ? {
        type: "columnFilter",
        targetKey: field,
        ...scanConfig,
        getCurrentValue: () => strValue,
        onSetValue: (next) => skFilters.setColumnFilter(field, next, currentOperator),
      }
    : undefined;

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
      {scanTarget && <SkScanButton target={scanTarget} isAr={isAr} compact />}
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
  const [selectedField, setSelectedField] = useState<string>("");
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

  const activeColumn =
    filterableColumns.find((col) => col.key === selectedField) ?? filterableColumns[0];
  const activeConfig = activeColumn ? skFilters.getColumnConfig(activeColumn.key) : undefined;

  const singleRowFilterBar = (
    <div className="sk-filter-overlay__row">
      <select
        value={activeColumn?.key ?? ""}
        onChange={(e) => setSelectedField(e.target.value)}
        aria-label={isAr ? "اختيار العمود للتصفية" : "Select column to filter"}
        className="sk-focus-ring shrink-0 w-[38%] max-w-[160px] px-2 py-1.5 sk-text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
      >
        {filterableColumns.map((col) => {
          const state = skFilters.getColumnState(col.key);
          const hasVal =
            state !== undefined &&
            state.value !== "" &&
            state.value !== undefined &&
            (!Array.isArray(state.value) || state.value.some((v) => String(v ?? "").trim() !== ""));
          const colLabel = col.label ?? col.key;
          return (
            <option key={col.key} value={col.key}>
              {hasVal ? `● ${colLabel}` : colLabel}
            </option>
          );
        })}
      </select>

      <div className="flex-1 min-w-0">
        {activeColumn && activeConfig && (
          <SkColumnFilterInput
            field={activeColumn.key}
            config={activeConfig}
            skFilters={skFilters}
            isAr={isAr}
          />
        )}
      </div>

      {skFilters.activeCount > 0 && (
        <button
          type="button"
          onClick={() => skFilters.clearAllFilters()}
          aria-label={isAr ? "مسح كل الفلاتر" : "Clear all filters"}
          title={isAr ? "مسح كل الفلاتر" : "Clear all filters"}
          className="sk-focus-ring shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      )}

      {bottomSheet && (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={isAr ? "إغلاق التصفية" : "Close filters"}
          className="sk-focus-ring shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const sheetPortal =
    bottomSheet && open ? (
      <div
        role="dialog"
        aria-modal="false"
        aria-label={isAr ? "تصفية السجلات" : "Filter records"}
        className="sk-filter-overlay"
      >
        <div className="sk-bottom-sheet sk-filter-overlay__panel">{singleRowFilterBar}</div>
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
        <div className="pt-2 border-t border-slate-200">{singleRowFilterBar}</div>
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
