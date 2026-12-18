/** Row actions showing up to 2 inline icon buttons plus a WAI-ARIA '...' overflow menu. */
import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import type { SkResolvedRowActions } from "../../core/types";

export interface SkRowActionsMenuProps {
  enabled?: boolean;
  allowedActions: SkResolvedRowActions;
  isOpen: boolean;
  isConfirmingDelete: boolean;
  retryAfterSeconds?: number;
  isAr?: boolean;
  onToggleOpen: () => void;
  onShow: () => void;
  onEdit: () => void;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

export const SkRowActionsMenu: React.FC<SkRowActionsMenuProps> = ({
  enabled = true,
  allowedActions,
  isOpen,
  isConfirmingDelete,
  retryAfterSeconds = 0,
  isAr = true,
  onToggleOpen,
  onShow,
  onEdit,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    isRtl: boolean;
  } | null>(null);

  const anyAllowed =
    enabled && (allowedActions.show || allowedActions.edit || allowedActions.delete);
  const hasOverflowActions = allowedActions.delete;

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;

    const rect = btn.getBoundingClientRect();
    const menuWidth = 176;
    const estimatedHeight = isConfirmingDelete ? 160 : 96;
    const isRtl =
      window.getComputedStyle
        ? window.getComputedStyle(btn).direction === "rtl"
        : isAr;

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const preferredLeft = isRtl ? rect.left : rect.right - menuWidth;
    const left = Math.max(8, Math.min(preferredLeft, window.innerWidth - menuWidth - 8));

    setMenuPos({
      left,
      isRtl,
      ...(openUpward
        ? { bottom: Math.max(8, window.innerHeight - rect.top + 4) }
        : { top: Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 64)) }),
    });
  }, [isAr, isConfirmingDelete]);

  useLayoutEffect(() => {
    if (!anyAllowed || !hasOverflowActions || !isOpen) {
      setMenuPos((prev) => (prev === null ? prev : null));
      return;
    }
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [anyAllowed, hasOverflowActions, isOpen, updatePosition]);

  if (!anyAllowed) return null;

  return (
    <div
      className="relative inline-flex items-center justify-center gap-1 flex-nowrap"
      data-sk-row-actions="true"
    >
      {allowedActions.show && (
        <button
          type="button"
          onClick={onShow}
          aria-label={isAr ? "عرض" : "Show"}
          title={isAr ? "عرض" : "Show"}
          className="sk-touch-target sk-focus-ring inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 bg-white text-sky-700 hover:bg-sky-50"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      )}

      {allowedActions.edit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={isAr ? "تعديل" : "Edit"}
          title={isAr ? "تعديل" : "Edit"}
          className="sk-touch-target sk-focus-ring inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 bg-white text-amber-700 hover:bg-amber-50"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}

      {hasOverflowActions && (
        <button
          ref={triggerRef}
          type="button"
          onClick={onToggleOpen}
          onKeyDown={(e) => {
            if (e.key === "Escape" && isOpen) {
              e.preventDefault();
              onToggleOpen();
              triggerRef.current?.focus?.();
            }
          }}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-label={isAr ? "إجراءات الصف" : "Row actions"}
          title={isAr ? "إجراءات الصف" : "Row actions"}
          className="sk-touch-target sk-focus-ring inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      )}

      {hasOverflowActions &&
        isOpen &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="menu"
            aria-label={isAr ? "إجراءات الصف" : "Row actions"}
            data-sk-row-actions="true"
            dir={menuPos.isRtl ? "rtl" : "ltr"}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onToggleOpen();
                triggerRef.current?.focus?.();
              }
            }}
            style={{
              position: "fixed",
              left: menuPos.left,
              ...(menuPos.top !== undefined ? { top: menuPos.top } : { bottom: menuPos.bottom }),
              width: 176,
            }}
            className="sk-toolbar-menu z-[9999] border rounded-lg shadow-xl p-1 sk-text-xs space-y-0.5 text-start max-h-[calc(100dvh-16px)] overflow-y-auto"
          >
            <div className="sk-mobile-menu-header">
              <span className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
                {isAr ? "إجراءات الصف" : "Row actions"}
              </span>
              <button
                type="button"
                onClick={() => {
                  onToggleOpen();
                  triggerRef.current?.focus?.();
                }}
                aria-label={isAr ? "إغلاق" : "Close"}
                className="sk-touch-target sk-focus-ring inline-flex items-center justify-center p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {!isConfirmingDelete ? (
              <button
                type="button"
                role="menuitem"
                disabled={retryAfterSeconds > 0}
                onClick={onRequestDelete}
                className="sk-focus-ring w-full flex items-center gap-2 px-2.5 py-2 rounded hover:bg-rose-50 text-rose-700 disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? "حذف" : "Delete"}</span>
              </button>
            ) : (
              <div className="p-1.5 space-y-1.5">
                <p className="sk-text-xs font-medium text-rose-700 px-1">
                  {isAr ? "تأكيد الحذف؟" : "Confirm delete?"}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={retryAfterSeconds > 0}
                    onClick={onConfirmDelete}
                    className="sk-focus-ring flex-1 px-2 py-1 rounded bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-40"
                  >
                    {isAr ? "نعم" : "Yes"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onCancelDelete}
                    className="sk-focus-ring flex-1 px-2 py-1 rounded border border-slate-200 text-slate-600"
                  >
                    {isAr ? "لا" : "No"}
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
