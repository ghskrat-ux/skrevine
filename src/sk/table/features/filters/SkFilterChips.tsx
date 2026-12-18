/** Renders active filter chips and clear-all control. */
import React from "react";
import { RotateCcw, X } from "lucide-react";

export interface SkFilterChipItem {
  id: string;
  label: string;
  onRemove: () => void;
}

export interface SkFilterChipsProps {
  enabled?: boolean;
  chips: SkFilterChipItem[];
  onClearAll: () => void;
  isAr?: boolean;
}

export const SkFilterChips: React.FC<SkFilterChipsProps> = ({
  enabled = true,
  chips,
  onClearAll,
  isAr = true,
}) => {
  if (!enabled || chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 sk-text-xs">
      <span className="sk-text-xs font-semibold text-slate-500">
        {isAr ? "الفلاتر الفعالة:" : "Active filters:"}
      </span>
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          onClick={chip.onRemove}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 max-w-full min-w-0"
        >
          <span className="truncate">{chip.label}</span>
          <X className="w-3 h-3 text-slate-500 shrink-0" />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="inline-flex items-center gap-1 px-2.5 py-1 sk-text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-md whitespace-nowrap"
      >
        <RotateCcw className="w-3 h-3" />
        <span>{isAr ? "مسح الكل" : "Clear all"}</span>
      </button>
    </div>
  );
};
