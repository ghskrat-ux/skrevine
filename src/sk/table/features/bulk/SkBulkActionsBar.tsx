/** Contextual bulk selection bar collapsing to N selected + Actions menu on compact widths. */
import React, { useMemo } from "react";
import { ChevronDown, Download, Pencil, Trash2, X } from "lucide-react";
import { useTranslate } from "@refinedev/core";
import type { SkExportFormat } from "../../core/types";
import { SkOverflowMenu, type SkToolbarActionItem } from "../../toolbar";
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
  compact?: boolean;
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
  compact = false,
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

  const compactMenuActions = useMemo<SkToolbarActionItem[]>(() => {
    const items: SkToolbarActionItem[] = [];
    if (canBulkEdit && onOpenBulkEdit) {
      items.push({
        id: "bulk-edit",
        label: t("sk.bulkEdit.button", undefined, isAr ? "تعديل جماعي" : "Bulk Edit"),
        icon: <Pencil className="w-3.5 h-3.5" />,
        priority: "primary",
        onSelect: onOpenBulkEdit,
      });
    }
    if (onExportSelected) {
      for (const fmt of exportFormats) {
        items.push({
          id: `bulk-export-${fmt}`,
          label: isAr ? `تصدير ${fmt.toUpperCase()}` : `Export ${fmt.toUpperCase()}`,
          icon: <Download className="w-3.5 h-3.5" />,
          priority: "secondary",
          onSelect: () => onExportSelected(fmt),
        });
      }
    }
    if (canDelete) {
      items.push({
        id: "bulk-delete",
        label: isAr ? "حذف المحدد" : "Delete selected",
        icon: <Trash2 className="w-3.5 h-3.5" />,
        priority: "primary",
        tone: "danger",
        disabled: retryAfterSeconds > 0,
        disabledReason:
          retryAfterSeconds > 0
            ? isAr
              ? `انتظر ${retryAfterSeconds}ث`
              : `Wait ${retryAfterSeconds}s`
            : undefined,
        onSelect: onRequestDelete,
      });
    }
    items.push({
      id: "bulk-clear",
      label: isAr ? "إلغاء التحديد" : "Clear",
      icon: <X className="w-3.5 h-3.5" />,
      priority: "secondary",
      onSelect: onClearSelection,
    });
    return items;
  }, [
    canBulkEdit,
    canDelete,
    exportFormats,
    isAr,
    onClearSelection,
    onExportSelected,
    onOpenBulkEdit,
    onRequestDelete,
    retryAfterSeconds,
    t,
  ]);

  if (!enabled) return null;
  if (selectedCount === 0 && !lastSummary) return null;

  return (
    <div className="flex flex-col gap-1.5 max-w-full min-w-0">
      {selectedCount > 0 && (
        <div className="flex flex-nowrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border border-sky-200 bg-sky-50/80 dark:bg-sky-950/50 dark:border-sky-800 sk-text-xs max-w-full min-w-0">
          <span className="font-semibold text-sky-900 dark:text-sky-100 tabular-nums whitespace-nowrap shrink-0">
            {isAr ? `تم تحديد ${selectedCount}` : `${selectedCount} selected`}
          </span>

          {confirmBulkDelete ? (
            <div className="inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={isDeleting || retryAfterSeconds > 0}
                onClick={onConfirmDelete}
                className="sk-touch-target sk-focus-ring px-2.5 py-1 rounded bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-40 whitespace-nowrap"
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
                className="sk-touch-target sk-focus-ring px-2 py-1 rounded border border-slate-200 bg-white text-slate-600 whitespace-nowrap"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
            </div>
          ) : compact ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <SkOverflowMenu
                actions={compactMenuActions}
                label={t("sk.toolbar.selectionActions", undefined, isAr ? "إجراءات" : "Actions")}
                ariaLabel={t("sk.toolbar.selectionActions", undefined, isAr ? "إجراءات التحديد" : "Selection actions")}
                showLabel={true}
                isAr={isAr}
                icon={<ChevronDown className="w-3.5 h-3.5" />}
              />
            </div>
          ) : (
            <div className="flex flex-nowrap items-center gap-1.5 min-w-0">
              {canBulkEdit && onOpenBulkEdit && (
                <button
                  type="button"
                  onClick={onOpenBulkEdit}
                  className="sk-focus-ring inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-300 bg-white text-sky-900 hover:bg-sky-50 font-medium whitespace-nowrap shrink-0"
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
                    className="sk-focus-ring px-2.5 py-1 rounded border border-sky-200 bg-white text-sky-900 hover:bg-sky-50 font-medium uppercase whitespace-nowrap shrink-0"
                  >
                    {isAr ? `تصدير ${fmt.toUpperCase()}` : `Export ${fmt.toUpperCase()}`}
                  </button>
                ))}

              {canDelete && (
                <button
                  type="button"
                  disabled={retryAfterSeconds > 0}
                  onClick={onRequestDelete}
                  title={
                    retryAfterSeconds > 0
                      ? isAr
                        ? `انتظر ${retryAfterSeconds}ث`
                        : `Wait ${retryAfterSeconds}s`
                      : undefined
                  }
                  className="sk-focus-ring inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 font-medium disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? "حذف المحدد" : "Delete selected"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClearSelection}
                className="sk-focus-ring text-slate-500 hover:text-slate-800 px-1.5 whitespace-nowrap shrink-0"
              >
                {isAr ? "إلغاء التحديد" : "Clear"}
              </button>
            </div>
          )}
        </div>
      )}

      {lastSummary && (
        <div className="flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 sk-text-xs text-slate-700">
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
            className="sk-inline-btn sk-focus-ring text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
