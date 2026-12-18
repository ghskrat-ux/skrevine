/** Saved views dropdown menu UI component. */
import React, { useState } from "react";
import { Bookmark, Check, Plus, Trash2, X } from "lucide-react";
import type { SkSavedView } from "../../core/types";

export interface SkSavedViewsMenuProps {
  enabled?: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  views: SkSavedView[];
  activeViewId: string | null;
  onSaveView: (name: string) => void;
  onApplyView: (view: SkSavedView) => void;
  onDeleteView: (viewId: string) => void;
  isAr?: boolean;
}

export const SkSavedViewsMenu: React.FC<SkSavedViewsMenuProps> = ({
  enabled = true,
  isOpen,
  onToggleOpen,
  views,
  activeViewId,
  onSaveView,
  onApplyView,
  onDeleteView,
  isAr = true,
}) => {
  const [newViewName, setNewViewName] = useState("");

  if (!enabled) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newViewName.trim()) return;
    onSaveView(newViewName);
    setNewViewName("");
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="sk-touch-target inline-flex items-center gap-1.5 px-2.5 py-1.5 sk-text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap"
      >
        <Bookmark className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>
          {isAr ? "العروض المحفوظة" : "Saved Views"}
          {views.length > 0 ? ` (${views.length})` : ""}
        </span>
      </button>

      {isOpen && (
        <div className="sk-popover-panel absolute z-40 mt-1.5 start-0 w-64 max-w-[min(16rem,calc(100vw-1.5rem))] bg-white border border-slate-200 rounded-lg shadow-lg p-2.5 space-y-2">
          <div className="sk-mobile-menu-header">
            <span className="sk-text-sm font-bold text-slate-900">
              {isAr ? "العروض المحفوظة" : "Saved Views"}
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
          <div className="sk-text-xs font-semibold text-slate-800">
            {isAr ? "حفظ العرض الحالي" : "Save current view"}
          </div>
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              placeholder={isAr ? "اسم العرض..." : "View name..."}
              className="flex-1 min-w-0 px-2.5 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 sk-text-xs font-medium bg-sky-600 text-white rounded-md hover:bg-sky-700 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? "حفظ" : "Save"}</span>
            </button>
          </form>

          <div className="sk-modal-body flex-1 border-t border-slate-100 pt-2 space-y-1 max-h-48 overflow-y-auto">
            {views.length === 0 ? (
              <p className="sk-text-xs text-slate-500 py-1">
                {isAr ? "لا توجد عروض محفوظة بعد." : "No saved views yet."}
              </p>
            ) : (
              views.map((view) => {
                const isActive = view.id === activeViewId;
                return (
                  <div
                    key={view.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border sk-text-xs ${
                      isActive
                        ? "border-sky-200 bg-sky-50 text-sky-900"
                        : "border-transparent hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onApplyView(view)}
                      className="flex items-center gap-1.5 flex-1 text-start min-w-0"
                    >
                      {isActive && <Check className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
                      <span className="truncate font-medium">{view.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteView(view.id)}
                      aria-label={isAr ? "حذف العرض" : "Delete view"}
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
