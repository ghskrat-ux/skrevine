/** Sticky generic DataToolbar combining SearchBox, FilterPanel, active filter chips, and optional actions. */
import React from "react";
import { X } from "lucide-react";
import {
  TABLE_REGISTRY,
  UNIFIED_TABLE_NAME,
  resolveTableName,
  type SuggestItem,
} from "../../shared/tableRegistry";
import { FilterPanel } from "./FilterPanel";
import { SearchBox } from "./SearchBox";
import type { UseTableQueryResult } from "./useTableQuery";

export interface DataToolbarProps {
  table: string;
  queryState: UseTableQueryResult<any>;
  isAr?: boolean;
  onSelectSuggestion?: (item: SuggestItem) => void;
  extraActions?: React.ReactNode;
}

function getColumnLabel(table: string, key: string, isAr: boolean): string {
  const canonical = resolveTableName(table);
  if (canonical === UNIFIED_TABLE_NAME) {
    for (const def of Object.values(TABLE_REGISTRY)) {
      const col = def.columns.find((c) => c.key === key);
      if (col) return isAr ? col.label : col.labelEn;
    }
    return key;
  }
  const col = TABLE_REGISTRY[canonical]?.columns.find((c) => c.key === key);
  return col ? (isAr ? col.label : col.labelEn) : key;
}

export const DataToolbar: React.FC<DataToolbarProps> = ({
  table,
  queryState,
  isAr = true,
  onSelectSuggestion,
  extraActions,
}) => {
  const hasFilters = queryState.filters.length > 0;

  return (
    <div className="sticky top-[56px] z-20 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 shadow-sm space-y-2 sk-no-print">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          table={table}
          value={queryState.q}
          onChange={queryState.setQ}
          onSelectSuggestion={onSelectSuggestion}
          isAr={isAr}
        />
        <FilterPanel
          table={table}
          filters={queryState.filters}
          onApply={queryState.setFilters}
          onClear={queryState.clearFilters}
          isAr={isAr}
        />
        {extraActions}
      </div>

      {hasFilters && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {queryState.filters.map((f, idx) => {
            const valText = Array.isArray(f.value) ? f.value.join(f.op === "between" ? " – " : ", ") : String(f.value);
            return (
              <span
                key={`${f.column}-${f.op}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-100 sk-text-xs"
              >
                <span className="font-semibold">{getColumnLabel(table, f.column, isAr)}:</span>
                <span dir="auto">{valText}</span>
                <button
                  type="button"
                  onClick={() => queryState.removeFilter(idx)}
                  aria-label={isAr ? "إزالة الفلتر" : "Remove filter"}
                  className="rounded hover:bg-sky-100 dark:hover:bg-sky-900 p-0.5"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </span>
            );
          })}
          <button
            type="button"
            onClick={queryState.clearFilters}
            className="sk-text-xs font-medium text-rose-700 hover:underline px-2 py-1"
          >
            {isAr ? "مسح الكل" : "Clear all"}
          </button>
        </div>
      )}
    </div>
  );
};
