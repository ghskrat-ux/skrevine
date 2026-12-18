/** Portal-positioned row actions dropdown showing only permitted actions. */
import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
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

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;

    const rect = btn.getBoundingClientRect();
    const menuWidth = 176;
    const estimatedHeight = isConfirmingDelete ? 196 : 148;
    const isRtl = window.getComputedStyle(btn).direction === "rtl";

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
  }, [isConfirmingDelete]);

  useLayoutEffect(() => {
    if (!anyAllowed || !isOpen) {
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
  }, [anyAllowed, isOpen, updatePosition]);

  if (!anyAllowed) return null;

  return (
    <div className="relative inline-flex justify-center" data-sk-row-actions="true">
      <button
        ref={triggerRef}
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-label={isAr ? "إجراءات الصف" : "Row actions"}
        className="sk-touch-target inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {isOpen &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-sk-row-actions="true"
            dir={menuPos.isRtl ? "rtl" : "ltr"}
            style={{
              position: "fixed",
              left: menuPos.left,
              ...(menuPos.top !== undefined ? { top: menuPos.top } : { bottom: menuPos.bottom }),
              width: 176,
            }}
            className="z-[9999] bg-white border border-slate-200 rounded-lg shadow-xl p-1 text-xs space-y-0.5 text-start max-h-[calc(100dvh-16px)] overflow-y-auto"
          >
            {allowedActions.show && (
              <button
                type="button"
                onClick={onShow}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded hover:bg-slate-50 text-slate-700 whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>{isAr ? "عرض" : "Show"}</span>
              </button>
            )}

            {allowedActions.edit && (
              <button
                type="button"
                onClick={onEdit}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded hover:bg-slate-50 text-slate-700 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{isAr ? "تعديل" : "Edit"}</span>
              </button>
            )}

            {allowedActions.delete &&
              (!isConfirmingDelete ? (
                <button
                  type="button"
                  disabled={retryAfterSeconds > 0}
                  onClick={onRequestDelete}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded hover:bg-rose-50 text-rose-700 disabled:opacity-40 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? "حذف" : "Delete"}</span>
                </button>
              ) : (
                <div className="p-1.5 border-t border-slate-100 space-y-1.5">
                  <p className="text-[11px] font-medium text-rose-700 px-1">
                    {isAr ? "تأكيد الحذف؟" : "Confirm delete?"}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={retryAfterSeconds > 0}
                      onClick={onConfirmDelete}
                      className="flex-1 px-2 py-1 rounded bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-40"
                    >
                      {isAr ? "نعم" : "Yes"}
                    </button>
                    <button
                      type="button"
                      onClick={onCancelDelete}
                      className="flex-1 px-2 py-1 rounded border border-slate-200 text-slate-600"
                    >
                      {isAr ? "لا" : "No"}
                    </button>
                  </div>
                </div>
              ))}
          </div>,
          document.body
        )}
    </div>
  );
};
