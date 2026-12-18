/** Presentation-only responsive table supporting auto, scroll, cards, and collapse modes. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { CrudSort } from "@refinedev/core";
import { AlertCircle, ArrowDown, ArrowUp, Minus, Plus, RotateCw } from "lucide-react";
import type {
  SkColumnPriority,
  SkResponsiveColumn,
  SkResponsiveTableMode,
  SkSelectionMode,
  SkTableBreakpoint,
  SkTableDensity,
  SkUseFiltersReturn,
} from "../core/types";
import { computeResponsiveColumns, DEFAULT_SK_BREAKPOINTS } from "../features/columns/skUseColumns";
import { SkColumnFilterRow, SkCompactFilterPanel } from "../features/filters/SkColumnFilterRow";
import { renderSkCell } from "./cellRenderer";

export interface SkResponsiveTableProps<TData extends Record<string, any> = Record<string, any>> {
  columns: SkResponsiveColumn<TData>[];
  data: TData[];
  rowKey?: (row: TData) => string | number;
  mode?: SkResponsiveTableMode;
  density?: SkTableDensity;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  containerWidth?: number;
  visibleColumns?: string[];
  hiddenColumns?: string[];
  breakpoints?: SkTableBreakpoint[];
  skFilters?: SkUseFiltersReturn;
  sorters?: CrudSort[];
  onSort?: (field: string, shiftKey?: boolean) => void;
  expandedRows?: Record<string, boolean>;
  onToggleRow?: (rowKey: string | number) => void;
  selectionMode?: SkSelectionMode;
  selectedRowKeys?: string[];
  onToggleRowSelection?: (rowKey: string | number) => void;
  onToggleSelectAll?: (checked: boolean) => void;
  stickyColumns?: boolean;
  renderRowActions?: (row: TData) => React.ReactNode;
  toolbar?: React.ReactNode;
  topBar?: React.ReactNode;
  mobileBottomBar?: React.ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  footer?: React.ReactNode;
  filterOpen?: boolean;
  onFilterOpenChange?: (open: boolean) => void;
  hideCompactFilterTrigger?: boolean;
  edgeToEdgeMobile?: boolean;
  isAr?: boolean;
}

const EMPTY_SORTERS: CrudSort[] = [];
const EMPTY_STRINGS: string[] = [];
const DEFAULT_ROW_KEY = (row: Record<string, any>) => row.id;

export function SkResponsiveTable<TData extends Record<string, any>>({
  columns,
  data,
  rowKey = DEFAULT_ROW_KEY as (row: TData) => string | number,
  mode = "auto",
  density = "normal",
  containerRef: externalRef,
  containerWidth: externalWidth,
  visibleColumns: externalVisibleCols,
  hiddenColumns: externalHiddenCols,
  breakpoints = DEFAULT_SK_BREAKPOINTS,
  skFilters,
  sorters = EMPTY_SORTERS,
  onSort,
  expandedRows: controlledExpandedRows,
  onToggleRow,
  selectionMode = "none",
  selectedRowKeys = EMPTY_STRINGS,
  onToggleRowSelection,
  onToggleSelectAll,
  stickyColumns = true,
  renderRowActions,
  toolbar,
  topBar,
  mobileBottomBar,
  loading = false,
  error = null,
  onRetry,
  emptyMessage,
  footer,
  filterOpen,
  onFilterOpenChange,
  hideCompactFilterTrigger = false,
  edgeToEdgeMobile = false,
  isAr = true,
}: SkResponsiveTableProps<TData>) {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const activeRef = externalRef ?? internalRef;
  const [internalWidth, setInternalWidth] = useState<number>(0);
  const [internalExpandedRows, setInternalExpandedRows] = useState<Record<string, boolean>>({});

  const expandedRows = controlledExpandedRows ?? internalExpandedRows;
  const selectedSet = useMemo(() => new Set(selectedRowKeys.map(String)), [selectedRowKeys]);

  useEffect(() => {
    if (externalWidth !== undefined) return;
    const el = activeRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const initialW = Math.round(el.getBoundingClientRect().width);
    setInternalWidth((prev) => (prev === initialW ? prev : initialW));
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const next = Math.round(entry.contentRect.width);
      setInternalWidth((prev) => (prev === next ? prev : next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeRef, externalWidth]);

  const width = externalWidth ?? internalWidth;
  const isCompact = width > 0 && width < 600;

  const computedCols = useMemo(() => {
    if (externalVisibleCols && externalHiddenCols) {
      return { visibleColumns: externalVisibleCols, hiddenColumns: externalHiddenCols };
    }
    const keys = columns.map((c) => c.key);
    const priorityMap: Record<string, SkColumnPriority> = {};
    columns.forEach((c) => {
      if (c.priority) priorityMap[c.key] = c.priority;
    });
    return computeResponsiveColumns(keys, width, priorityMap, breakpoints);
  }, [breakpoints, columns, externalHiddenCols, externalVisibleCols, width]);

  const effectiveMode: "scroll" | "cards" | "collapse" | "full" = useMemo(() => {
    if (mode === "scroll") return "scroll";
    if (mode === "cards") return "cards";
    if (mode === "collapse") return "collapse";
    if (isCompact) return "cards";
    if (computedCols.hiddenColumns.length > 0) return "collapse";
    return "full";
  }, [computedCols.hiddenColumns.length, isCompact, mode]);

  const displayedColumns = useMemo(() => {
    if (effectiveMode === "collapse") {
      const visSet = new Set(computedCols.visibleColumns);
      return columns.filter((c) => visSet.has(c.key));
    }
    return columns;
  }, [columns, computedCols.visibleColumns, effectiveMode]);

  const collapsedColumns = useMemo(() => {
    if (effectiveMode !== "collapse") return [];
    const hiddenSet = new Set(computedCols.hiddenColumns);
    return columns.filter((c) => hiddenSet.has(c.key));
  }, [columns, computedCols.hiddenColumns, effectiveMode]);

  const showExpandColumn = effectiveMode === "collapse" && collapsedColumns.length > 0;
  const showSelectionColumn = selectionMode !== "none";
  const showActionsColumn = Boolean(renderRowActions);
  const showCompactFilters = Boolean(
    skFilters && (isCompact || (width > 0 && width <= 640) || effectiveMode === "cards")
  );
  const useSticky = effectiveMode === "scroll" && stickyColumns;

  const totalColSpan =
    displayedColumns.length +
    (showExpandColumn ? 1 : 0) +
    (showSelectionColumn ? 1 : 0) +
    (showActionsColumn ? 1 : 0);

  const toggleRow = (idKey: string) => {
    if (onToggleRow) {
      onToggleRow(idKey);
      return;
    }
    setInternalExpandedRows((prev) => ({ ...prev, [idKey]: !prev[idKey] }));
  };

  const renderSortIcon = (field: string) => {
    const idx = sorters.findIndex((s) => s.field === field);
    if (idx === -1) return null;
    const match = sorters[idx];
    return (
      <span className="inline-flex items-center gap-0.5 text-sky-600 shrink-0">
        {match.order === "asc" ? (
          <ArrowUp className="w-3.5 h-3.5" />
        ) : (
          <ArrowDown className="w-3.5 h-3.5" />
        )}
        {sorters.length > 1 && (
          <span className="sk-text-xs font-mono font-bold tabular-nums">{idx + 1}</span>
        )}
      </span>
    );
  };

  const renderCellContent = (col: SkResponsiveColumn<TData>, row: TData) =>
    renderSkCell(col, row, isAr);

  const filterDescriptors = columns.map((c) => ({
    key: c.key,
    label: c.header,
    align: c.align,
  }));

  const visibleFilterDescriptors = displayedColumns.map((c) => ({
    key: c.key,
    label: c.header,
    align: c.align,
  }));

  const prefixFilterColumns = [
    ...(showExpandColumn ? [{ key: "__expand__" }] : []),
    ...(showSelectionColumn ? [{ key: "__select__" }] : []),
  ];
  const suffixFilterColumns = showActionsColumn ? [{ key: "__actions__" }] : [];

  const allDisplayedSelected =
    data.length > 0 && data.every((row) => selectedSet.has(String(rowKey(row))));

  return (
    <div
      ref={activeRef}
      data-mode={mode}
      data-effective-mode={effectiveMode}
      data-density={density}
      data-edge-mobile={edgeToEdgeMobile ? "true" : undefined}
      className={`sk-table-container bg-white overflow-x-clip ${
        edgeToEdgeMobile
          ? "border-y border-s-0 border-e-0 sm:border border-slate-200 rounded-none sm:rounded-lg"
          : "border border-slate-200 rounded-lg"
      }`}
    >
      {toolbar}
      {topBar}

      {skFilters && showCompactFilters && (
        <SkCompactFilterPanel
          columns={filterDescriptors}
          skFilters={skFilters}
          bottomSheet={width > 0 && width <= 640}
          isOpen={filterOpen}
          onOpenChange={onFilterOpenChange}
          hideTrigger={hideCompactFilterTrigger}
          isAr={isAr}
        />
      )}

      {skFilters &&
        !showCompactFilters &&
        showExpandColumn &&
        collapsedColumns.some((c) => skFilters.hasColumnFilter(c.key)) && (
          <SkCompactFilterPanel
            columns={collapsedColumns.map((c) => ({ key: c.key, label: c.header }))}
            skFilters={skFilters}
            isAr={isAr}
          />
        )}

      {error ? (
        <div className="p-4 sm:p-6 text-center space-y-2.5 bg-rose-50/40">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-rose-100 text-rose-700">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="sk-text-sm font-semibold text-slate-900">
              {isAr ? "تعذر تحميل البيانات" : "Failed to load data"}
            </p>
            <p className="sk-text-xs text-rose-700 max-w-md mx-auto">{error}</p>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="sk-touch-target inline-flex items-center gap-1.5 px-4 py-2 sk-text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
            </button>
          )}
        </div>
      ) : (
        <div
          className={
            effectiveMode === "cards"
              ? "w-full min-w-0 overflow-x-clip"
              : "sk-table-scroll"
          }
        >
          <table className="sk-table w-full sk-text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 sk-text-xs font-semibold">
                {showExpandColumn && (
                  <th
                    className="w-10 text-center whitespace-nowrap"
                    aria-label={isAr ? "توسيع" : "Expand"}
                  />
                )}
                {showSelectionColumn && (
                  <th
                    className={`w-11 text-center whitespace-nowrap ${
                      useSticky ? "sk-sticky-start" : ""
                    }`}
                  >
                    {selectionMode === "multiple" && onToggleSelectAll ? (
                      <input
                        type="checkbox"
                        checked={allDisplayedSelected}
                        onChange={(e) => onToggleSelectAll(e.target.checked)}
                        aria-label={isAr ? "تحديد الكل" : "Select all"}
                        className="rounded border-slate-300 text-sky-600 focus:ring-0"
                      />
                    ) : null}
                  </th>
                )}
                {displayedColumns.map((col, colIndex) => {
                  const isFirstDataCol = colIndex === 0;
                  const stickyFirstStyle =
                    useSticky && isFirstDataCol
                      ? { insetInlineStart: showSelectionColumn ? "44px" : "0px" }
                      : undefined;
                  return (
                    <th
                      key={col.key}
                      style={stickyFirstStyle}
                      className={`whitespace-nowrap ${col.align === "end" ? "text-end" : "text-start"} ${
                        useSticky && isFirstDataCol ? "sk-sticky-start" : ""
                      }`}
                    >
                      {col.sortable && onSort ? (
                        <button
                          type="button"
                          onClick={(e) => onSort(col.key, e.shiftKey)}
                          title={
                            isAr
                              ? "انقر للترتيب · Shift+نقر لترتيب متعدد الأعمدة"
                              : "Click to sort · Shift+click for multi-column sort"
                          }
                          className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900"
                        >
                          <span>{col.header}</span>
                          {renderSortIcon(col.key)}
                        </button>
                      ) : (
                        <span>{col.header}</span>
                      )}
                    </th>
                  );
                })}
                {showActionsColumn && (
                  <th
                    className={`w-28 text-center whitespace-nowrap ${
                      useSticky ? "sk-sticky-end" : ""
                    }`}
                  >
                    {isAr ? "إجراءات" : "Actions"}
                  </th>
                )}
              </tr>

              {skFilters && !showCompactFilters && (
                <SkColumnFilterRow
                  columns={[...prefixFilterColumns, ...visibleFilterDescriptors, ...suffixFilterColumns]}
                  skFilters={skFilters}
                  isCompact={false}
                  isAr={isAr}
                />
              )}
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={totalColSpan} data-empty="true">
                      <div className="space-y-2 py-1">
                        <div className="h-4 bg-slate-100 rounded animate-pulse w-full" />
                        {effectiveMode === "cards" && (
                          <div className="h-3 bg-slate-100 rounded animate-pulse w-2/3" />
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td
                    colSpan={totalColSpan}
                    data-empty="true"
                    className="py-10 text-center sk-text-sm text-slate-500"
                  >
                    {emptyMessage ?? (isAr ? "لا توجد بيانات مطابقة." : "No matching records.")}
                  </td>
                </tr>
              ) : (
                data.map((row) => {
                  const idKey = String(rowKey(row));
                  const isExpanded = Boolean(expandedRows[idKey]);
                  const isSelected = selectedSet.has(idKey);

                  return (
                    <React.Fragment key={idKey}>
                      <tr
                        className={`transition-colors ${
                          isSelected ? "bg-sky-50/60" : "hover:bg-slate-50/80"
                        }`}
                      >
                        {showExpandColumn && (
                          <td className="text-center align-middle">
                            <button
                              type="button"
                              onClick={() => toggleRow(idKey)}
                              aria-expanded={isExpanded}
                              aria-label={isAr ? "عرض الأعمدة المخفية" : "Toggle hidden columns"}
                              className="sk-inline-btn inline-flex items-center justify-center w-6 h-6 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                            >
                              {isExpanded ? (
                                <Minus className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>
                        )}

                        {showSelectionColumn && (
                          <td
                            data-label={isAr ? "تحديد" : "Select"}
                            className={`text-center align-middle ${
                              useSticky ? "sk-sticky-start" : ""
                            }`}
                          >
                            <input
                              type={selectionMode === "single" ? "radio" : "checkbox"}
                              name={selectionMode === "single" ? "sk-row-select" : undefined}
                              checked={isSelected}
                              onChange={() => onToggleRowSelection?.(idKey)}
                              aria-label={isAr ? `تحديد الصف ${idKey}` : `Select row ${idKey}`}
                              className="rounded border-slate-300 text-sky-600 focus:ring-0"
                            />
                          </td>
                        )}

                        {displayedColumns.map((col, colIndex) => {
                          const isFirstDataCol = colIndex === 0;
                          const stickyFirstStyle =
                            useSticky && isFirstDataCol
                              ? { insetInlineStart: showSelectionColumn ? "44px" : "0px" }
                              : undefined;
                          return (
                            <td
                              key={col.key}
                              data-label={col.header}
                              style={stickyFirstStyle}
                              className={`${col.align === "end" ? "text-end" : "text-start"} ${
                                useSticky && isFirstDataCol ? "sk-sticky-start" : ""
                              }`}
                            >
                              {renderCellContent(col, row)}
                            </td>
                          );
                        })}

                        {showActionsColumn && (
                          <td
                            data-label={isAr ? "إجراءات" : "Actions"}
                            className={`text-center align-middle ${
                              useSticky ? "sk-sticky-end" : ""
                            }`}
                          >
                            {renderRowActions?.(row)}
                          </td>
                        )}
                      </tr>

                      {showExpandColumn && isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={totalColSpan}>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 py-1 min-w-0 max-w-full">
                              {collapsedColumns.map((hiddenCol) => (
                                <div
                                  key={hiddenCol.key}
                                  className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded border border-slate-200 bg-white sk-text-xs min-w-0 max-w-full overflow-hidden"
                                >
                                  <span className="font-semibold text-slate-500 shrink-0">
                                    {hiddenCol.header}
                                  </span>
                                  <span className="text-slate-800 min-w-0 break-words">
                                    {renderCellContent(hiddenCol, row)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {footer && (
        <div className="sk-table-footer border-t border-slate-200 bg-slate-50 sk-text-xs text-slate-600">
          {footer}
        </div>
      )}

      {mobileBottomBar && (
        <div className="sk-mobile-bottom-bar">{mobileBottomBar}</div>
      )}
    </div>
  );
}
