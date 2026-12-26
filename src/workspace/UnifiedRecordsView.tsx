/** Generic unified view querying all registered tables in parallel via /api/query/unified and grouping under headings. */
import React, { useCallback, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { API_URL } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";
import { DataToolbar, useTableQuery } from "../query";
import {
  SkDataTable,
  SkLabelPrint,
  SkPrintAction,
  SkPrintFooter,
  SkPrintHeader,
  type SkLabelItem,
} from "../sk";
import { buildRelatedColumns } from "./relatedColumns";

export interface UnifiedRecordsViewProps {
  isAr: boolean;
  refreshKey?: number;
}

function toApiResource(tableName: string): string {
  return tableName === "work_orders" ? "workOrders" : tableName;
}

export const UnifiedRecordsView: React.FC<UnifiedRecordsViewProps> = ({ isAr, refreshKey = 0 }) => {
  const queryState = useTableQuery("unified", { initialPageSize: 10, refreshKey });
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const labelItems = useMemo<SkLabelItem[]>(() => {
    const items: SkLabelItem[] = [];
    for (const group of queryState.groups) {
      for (const r of group.rows) {
        const code = String(r.barcode ?? r.orderNo ?? r.vin ?? r.id ?? "");
        if (!code) continue;
        items.push({
          code,
          title: String(r.orderNo ?? r.plateNumber ?? r.name ?? `#${r.id}`),
          subtitle: isAr ? group.label : group.labelEn,
        });
      }
    }
    return items;
  }, [queryState.groups, isAr]);

  const handleResetDb = useCallback(async () => {
    setResetting(true);
    setResetError(null);
    try {
      const res = await fetch(`${API_URL}/reset`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        setResetError(
          json?.error?.message ||
            (isAr ? "تعذّرت إعادة تعيين البيانات." : "Failed to reset data."),
        );
        return;
      }
      queryState.refresh();
    } catch {
      setResetError(isAr ? "تعذّرت إعادة تعيين البيانات." : "Failed to reset data.");
    } finally {
      setResetting(false);
    }
  }, [queryState, isAr]);

  return (
    <section className="space-y-3 min-w-0">
      <SkPrintHeader
        title={isAr ? "تقرير الصيانة الموحّد" : "Unified Maintenance Report"}
        subtitle={isAr ? "بحث وتصفية شاملة عبر جميع الجداول المسجّلة" : "Unified search & filter across all registered tables"}
        meta={new Date().toISOString().slice(0, 10)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sk-no-print">
        <div className="min-w-0">
          <h1 className="sk-text-lg font-bold text-slate-900 dark:text-slate-100">
            {isAr ? "العرض الموحّد لجميع الجداول" : "Unified View Across All Tables"}
          </h1>
          <p className="sk-text-xs text-slate-600 dark:text-slate-400">
            {isAr
              ? `إجمالي النتائج المطابقة: ${queryState.total}`
              : `Total matching results: ${queryState.total}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <SkPrintAction
            documentTitle={isAr ? "تقرير الصيانة الموحّد" : "Unified Maintenance Report"}
            isAr={isAr}
            compact
          />
          <SkLabelPrint items={labelItems} isAr={isAr} compact />
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleResetDb()}
            aria-label={isAr ? "إعادة تعيين البيانات التجريبية" : "Reset demo database"}
            title={isAr ? "إعادة تعيين البيانات" : "Reset demo data"}
            className="sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 sk-text-xs font-medium disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{isAr ? "إعادة تعيين" : "Reset"}</span>
          </button>
        </div>
      </div>

      <DataToolbar table="unified" queryState={queryState} isAr={isAr} />

      {resetError && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 sk-text-xs text-rose-800 sk-no-print">
          {resetError}
        </div>
      )}

      {queryState.error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 sk-text-xs text-rose-800">
          {queryState.error}
        </div>
      )}

      <div className="space-y-4">
        {queryState.groups.map((group) => {
          const cols = buildRelatedColumns(group.table, isAr);
          const heading = isAr ? group.label : group.labelEn;
          return (
            <div key={group.table} className="space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="sk-text-base font-bold text-slate-900 dark:text-slate-100">
                  {heading}
                </h2>
                <span className="sk-text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {group.total}
                </span>
              </div>

              <SkDataTable
                data={group.rows}
                resource={toApiResource(group.table)}
                columns={cols}
                isAr={isAr}
                loading={queryState.loading}
                emptyMessage={isAr ? "لا توجد نتائج مطابقة" : "No matching results"}
                persistKey={`workshop_unified_${group.table}_v2`}
                features={{
                  sorting: false,
                  filters: false,
                  search: false,
                  pagination: false,
                  rowActions: true,
                  columnPicker: false,
                  density: false,
                  export: false,
                  create: false,
                  savedViews: false,
                  bulkEdit: false,
                }}
              />
            </div>
          );
        })}

        {!queryState.loading && !queryState.error && queryState.groups.length === 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center sk-text-sm text-slate-600 dark:text-slate-300">
            {isAr ? "لا توجد جداول متاحة لهذا الدور." : "No tables available for this role."}
          </div>
        )}
      </div>

      <SkPrintFooter
        left={isAr ? "قاعدة البيانات الموحّدة — Cloud SQL (PostgreSQL)" : "Unified Database — Cloud SQL (PostgreSQL)"}
        right="Generic Query Engine"
      />
    </section>
  );
};
