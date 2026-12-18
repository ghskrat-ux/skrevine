/** Record details modal backed by Refine useShow, filtering out unreadable fields and handling 404. */
import React, { useEffect } from "react";
import { useShow, type BaseRecord } from "@refinedev/core";
import { AlertCircle, X } from "lucide-react";
import { skIsNotFoundError } from "../contract/skEnvelope";
import { skIsFieldReadable } from "../contract/skResourceDefinition";
import type { SkResourceDefinition, SkResponsiveColumn } from "../core/types";
import { renderSkCell } from "./cellRenderer";

export interface SkRowShowModalProps<TData extends BaseRecord = BaseRecord> {
  resource?: string;
  row: TData | null;
  rowId: string | number | null;
  columns: SkResponsiveColumn<TData>[];
  resourceDefinition?: SkResourceDefinition | null;
  isAr?: boolean;
  onClose: () => void;
}

export function SkRowShowModal<TData extends BaseRecord = BaseRecord>({
  resource,
  row,
  rowId,
  columns,
  resourceDefinition,
  isAr = true,
  onClose,
}: SkRowShowModalProps<TData>) {
  const isEnabled = Boolean(row && rowId !== null && rowId !== undefined);
  const { result, query } = useShow<TData>({
    resource: resource ?? "__sk_local__",
    id: rowId ?? "",
    queryOptions: { enabled: Boolean(resource) && isEnabled },
  });

  useEffect(() => {
    if (!isEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isEnabled, onClose]);

  if (!isEnabled || !row) return null;

  const isNotFound = Boolean(resource && query.isError && skIsNotFoundError(query.error));
  const record = (resource ? result : row) ?? row;
  const readableColumns = columns.filter((col) => {
    if (!resourceDefinition) return true;
    const def = resourceDefinition.fields[col.key];
    return def ? skIsFieldReadable(def) : true;
  });

  return (
    <div
      className="sk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? `تفاصيل السجل #${String(rowId)}` : `Record #${String(rowId)}`}
      onClick={onClose}
    >
      <div
        className="sk-modal-panel w-full max-w-lg rounded-xl border border-slate-200 bg-white dark:bg-slate-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <h3 className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
            {isAr ? `تفاصيل السجل #${String(rowId)}` : `Record #${String(rowId)}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="sk-touch-target sk-focus-ring p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="sk-modal-body p-4 flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {resource && query.isLoading ? (
            <div className="space-y-2.5 py-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-5 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : isNotFound ? (
            <div className="py-6 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-amber-600 mx-auto" />
              <p className="sk-text-sm font-semibold text-slate-900">
                {isAr ? "السجل غير موجود" : "not found"}
              </p>
              <p className="sk-text-xs text-slate-500">
                {isAr ? "ربما تم حذف هذا السجل أو تغيّر معرّفه." : "This record may have been deleted."}
              </p>
            </div>
          ) : (
            readableColumns.map((col) => (
              <div
                key={col.key}
                className="py-2.5 flex items-start justify-between gap-4 sk-text-xs"
              >
                <span className="font-semibold text-slate-500 shrink-0">{col.header}</span>
                <div className="text-end text-slate-800 dark:text-slate-100 min-w-0">
                  {renderSkCell(col, record, isAr)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
