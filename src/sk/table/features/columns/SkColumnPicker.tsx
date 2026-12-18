/** Column picker and ordering popover component. */
import React from "react";
import { ArrowDown, ArrowUp, Columns3, RotateCcw, X } from "lucide-react";
import type { SkResponsiveColumn } from "../../core/types";

export interface SkColumnPickerProps<TData = Record<string, any>> {
  enabled?: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  columns: SkResponsiveColumn<TData>[];
  columnOrder: string[];
  hiddenByUser: string[];
  visibleCount: number;
  onToggleVisibility: (key: string) => void;
  onMoveColumn: (key: string, direction: "up" | "down") => void;
  onResetColumns: () => void;
  isAr?: boolean;
}

export function SkColumnPicker<TData = Record<string, any>>({
  enabled = true,
  isOpen,
  onToggleOpen,
  columns,
  columnOrder,
  hiddenByUser,
  visibleCount,
  onToggleVisibility,
  onMoveColumn,
  onResetColumns,
  isAr = true,
}: SkColumnPickerProps<TData>) {
  if (!enabled || columns.length === 0) return null;

  const colMap = new Map(columns.map((c) => [c.key, c]));

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="sk-touch-target inline-flex items-center gap-1.5 px-2.5 py-1.5 sk-text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap"
      >
        <Columns3 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
        <span>
          {isAr
            ? `الأعمدة (${visibleCount}/${columns.length})`
            : `Columns (${visibleCount}/${columns.length})`}
        </span>
      </button>

      {isOpen && (
        <div className="sk-popover-panel absolute z-40 mt-1.5 start-0 w-64 max-w-[min(16rem,calc(100vw-1.5rem))] bg-white border border-slate-200 rounded-lg shadow-lg p-2 space-y-2">
          <div className="sk-mobile-menu-header">
            <span className="sk-text-sm font-bold text-slate-900">
              {isAr ? "إظهار وترتيب الأعمدة" : "Columns & Order"}
            </span>
            <button
              type="button"
              onClick={onToggleOpen}
              aria-label={isAr ? "إغلاق" : "Close"}
              className="sk-touch-target sk-focus-ring p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span className="sk-text-xs font-semibold text-slate-800">
              {isAr ? "إظهار وترتيب الأعمدة" : "Columns & Order"}
            </span>
            <button
              type="button"
              onClick={onResetColumns}
              className="inline-flex items-center gap-1 sk-text-xs text-sky-700 hover:underline px-1.5 py-0.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isAr ? "استعادة" : "Reset"}</span>
            </button>
          </div>

          <div className="sk-modal-body flex-1 max-h-60 overflow-y-auto space-y-1">
            {columnOrder.map((key, idx) => {
              const col = colMap.get(key);
              if (!col) return null;
              const visible = !hiddenByUser.includes(key);
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded hover:bg-slate-50"
                >
                  <label className="flex items-center gap-2 sk-text-xs text-slate-700 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={() => onToggleVisibility(key)}
                      className="rounded border-slate-300 text-sky-600 focus:ring-0"
                    />
                    <span className="truncate">{col.header}</span>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveColumn(key, "up")}
                      aria-label={isAr ? "تحريك للأعلى" : "Move up"}
                      className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === columnOrder.length - 1}
                      onClick={() => onMoveColumn(key, "down")}
                      aria-label={isAr ? "تحريك للأسفل" : "Move down"}
                      className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
