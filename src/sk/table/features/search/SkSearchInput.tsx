/** Global search input UI for the table toolbar. */
import React from "react";
import { Search, X } from "lucide-react";

export interface SkSearchInputProps {
  enabled?: boolean;
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  maxLength?: number;
  isAr?: boolean;
}

export const SkSearchInput: React.FC<SkSearchInputProps> = ({
  enabled = true,
  value,
  onChange,
  onClear,
  maxLength = 100,
  isAr = true,
}) => {
  if (!enabled) return null;

  return (
    <div className="relative w-full min-w-0 sm:w-auto sm:flex-1 sm:min-w-[200px] max-w-md">
      <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
      <input
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={isAr ? "بحث عام في الجدول..." : "Global table search..."}
        className="w-full ps-8 pe-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-sky-500"
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          aria-label={isAr ? "مسح البحث" : "Clear search"}
          className="sk-inline-btn p-0.5 absolute top-1/2 -translate-y-1/2 end-1.5 text-slate-400 hover:text-slate-700"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
