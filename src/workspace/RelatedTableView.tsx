/** Reusable table view powered strictly by useTableQuery, DataToolbar, and server-side pagination/sorting. */
import React, { useMemo } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { TABLE_REGISTRY, resolveTableName } from "../../shared/tableRegistry";
import { DataToolbar, useTableQuery } from "../query";
import { SkDataTable } from "../sk";
import { buildRelatedColumns } from "./relatedColumns";

export interface RelatedTableViewProps {
  resource: "workOrders" | "vehicles" | "customers" | "branches" | "work_orders";
  title: string;
  subtitle: string;
  createLabel: string;
  isAr: boolean;
  refreshKey?: number;
}

export const RelatedTableView: React.FC<RelatedTableViewProps> = ({
  resource,
  title,
  subtitle,
  createLabel,
  isAr,
  refreshKey = 0,
}) => {
  const canonical = resolveTableName(resource);
  const queryState = useTableQuery(canonical, { initialPageSize: 10, refreshKey });
  const columns = useMemo(() => buildRelatedColumns(canonical, isAr), [isAr, canonical]);
  const sortableCols = useMemo(
    () => (TABLE_REGISTRY[canonical]?.columns ?? []).filter((c) => c.sortable),
    [canonical],
  );
  const totalPages = Math.max(1, Math.ceil(queryState.total / queryState.pageSize));
  const apiResource = canonical === "work_orders" ? "workOrders" : canonical;

  return (
    <section className="space-y-3 min-w-0">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
        <h1 className="sk-text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h1>
        <p className="sk-text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
      </div>

      <DataToolbar
        table={canonical}
        queryState={queryState}
        isAr={isAr}
        extraActions={
          sortableCols.length > 0 ? (
            <label className="inline-flex items-center gap-1.5 shrink-0 sk-text-xs text-slate-600 dark:text-slate-300">
              <ArrowUpDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <select
                value={queryState.sort}
                aria-label={isAr ? "ترتيب حسب" : "Sort by"}
                onChange={(e) => queryState.setSort(e.target.value)}
                className="sk-touch-target sk-focus-ring min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 sk-text-xs text-slate-800 dark:text-slate-100"
              >
                <option value="">{isAr ? "الترتيب الافتراضي" : "Default order"}</option>
                {sortableCols.map((col) => {
                  const lbl = isAr ? col.label : col.labelEn;
                  return (
                    <React.Fragment key={col.key}>
                      <option value={col.key}>{`${lbl} (${isAr ? "تصاعدي" : "Asc"})`}</option>
                      <option value={`-${col.key}`}>{`${lbl} (${isAr ? "تنازلي" : "Desc"})`}</option>
                    </React.Fragment>
                  );
                })}
              </select>
            </label>
          ) : null
        }
      />

      {queryState.error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 sk-text-xs text-rose-800">
          {queryState.error}
        </div>
      )}

      <SkDataTable
        data={queryState.rows}
        resource={apiResource}
        columns={columns}
        isAr={isAr}
        loading={queryState.loading}
        persistKey={`workshop_${canonical}_v2`}
        labels={{ create: createLabel }}
        toolbar={{ overflow: "auto", maxVisible: 4 }}
        features={{
          sorting: false,
          filters: false,
          search: false,
          pagination: false,
          selection: "multiple",
          columnPicker: true,
          density: true,
          export: ["csv", "xlsx"],
          rowActions: true,
          create: true,
          savedViews: false,
          bulkEdit: true,
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 sk-no-print">
        <span className="sk-text-xs text-slate-600 dark:text-slate-400">
          {isAr
            ? `صفحة ${queryState.page} من ${totalPages} — الإجمالي: ${queryState.total}`
            : `Page ${queryState.page} of ${totalPages} — Total: ${queryState.total}`}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={queryState.page <= 1 || queryState.loading}
            onClick={() => queryState.setPage(queryState.page - 1)}
            aria-label={isAr ? "الصفحة السابقة" : "Previous page"}
            className="sk-touch-target min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            disabled={queryState.page >= totalPages || queryState.loading}
            onClick={() => queryState.setPage(queryState.page + 1)}
            aria-label={isAr ? "الصفحة التالية" : "Next page"}
            className="sk-touch-target min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </section>
  );
};
