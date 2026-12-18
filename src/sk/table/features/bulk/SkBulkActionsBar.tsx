/** Bulk actions bar showing selected count, permitted export/delete actions, and batch summary. */
import React from "react";
import { Pencil, Trash2, X } from "lucide-react";
import { useTranslate } from "@refinedev/core";
import type { SkExportFormat } from "../../core/types";
import type { SkBulkSummary } from "./skUseBulkActions";

export interface SkBulkActionsBarProps {
  enabled?: boolean;
  selectedCount: number;
  canDelete?: boolean;
  canBulkEdit?: boolean;
  exportFormats?: SkExportFormat[];
  confirmBulkDelete: boolean;
  isDeleting?: boolean;
  retryAfterSeconds?: number;
  lastSummary: SkBulkSummary | null;
  onOpenBulkEdit?: () => void;
  onExportSelected?: (format: SkExportFormat) => void;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onClearSelection: () => void;
  onClearSummary: () => void;
  isAr?: boolean;
}

export const SkBulkActionsBar: React.FC<SkBulkActionsBarProps> = ({
  enabled = true,
  selectedCount,
  canDelete = true,
  canBulkEdit = false,
  exportFormats = [],
  confirmBulkDelete,
  isDeleting = false,
  retryAfterSeconds = 0,
  lastSummary,
  onOpenBulkEdit,
  onExportSelected,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
  onClearSelection,
  onClearSummary,
  isAr = true,
}) => {
  const t = useTranslate();
  if (!enabled) return null;
  if (selectedCount === 0 && !lastSummary) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 max-w-full min-w-0">
      {selectedCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-lg border border-sky-200 bg-sky-50/70 text-xs max-w-full min-w-0">
          <span className="font-semibold text-sky-900 tabular-nums">
            {isAr ? `تم تحديد ${selectedCount}` : `${selectedCount} selected`}
          </span>

          {canBulkEdit && onOpenBulkEdit && (
            <button
              type="button"
              onClick={onOpenBulkEdit}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-300 bg-white text-sky-900 hover:bg-sky-50 font-medium whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t("sk.bulkEdit.button", undefined, isAr ? "تعديل جماعي" : "Bulk Edit")}</span>
            </button>
          )}

          {onExportSelected &&
            exportFormats.map((fmt) => (
              <button
                key={`bulk-${fmt}`}
                type="button"
                onClick={() => onExportSelected(fmt)}
                className="px-2.5 py-1 rounded border border-sky-200 bg-white text-sky-900 hover:bg-sky-50 font-medium uppercase whitespace-nowrap"
              >
                {isAr ? `تصدير ${fmt.toUpperCase()}` : `Export ${fmt.toUpperCase()}`}
              </button>
            ))}

          {canDelete &&
            (!confirmBulkDelete ? (
              <button
                type="button"
                disabled={retryAfterSeconds > 0}
                onClick={onRequestDelete}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 font-medium disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? "حذف المحدد" : "Delete selected"}</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={isDeleting || retryAfterSeconds > 0}
                  onClick={onConfirmDelete}
                  className="px-2.5 py-1 rounded bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-40 whitespace-nowrap"
                >
                  {retryAfterSeconds > 0
                    ? isAr
                      ? `انتظر ${retryAfterSeconds}ث`
                      : `Wait ${retryAfterSeconds}s`
                    : isDeleting
                    ? isAr
                      ? "جارٍ الحذف..."
                      : "Deleting..."
                    : isAr
                    ? "تأكيد الحذف"
                    : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={onCancelDelete}
                  className="px-2 py-1 rounded border border-slate-200 bg-white text-slate-600 whitespace-nowrap"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
              </div>
            ))}

          <button
            type="button"
            onClick={onClearSelection}
            className="text-slate-500 hover:text-slate-800 px-1.5 whitespace-nowrap"
          >
            {isAr ? "إلغاء التحديد" : "Clear"}
          </button>
        </div>
      )}

      {lastSummary && (
        <div className="flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700">
          <span>
            {isAr
              ? `تم تطبيق ${lastSummary.appliedCount}، مرفوض ${lastSummary.rejected.length}`
              : `Applied ${lastSummary.appliedCount}, rejected ${lastSummary.rejected.length}`}
          </span>
          {lastSummary.rejected.length > 0 && (
            <span className="text-rose-700">
              ({lastSummary.rejected.map((r) => `#${r.id}: ${r.message}`).join(" | ")})
            </span>
          )}
          <button
            type="button"
            onClick={onClearSummary}
            aria-label={isAr ? "إغلاق الملخص" : "Dismiss summary"}
            className="sk-inline-btn text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
