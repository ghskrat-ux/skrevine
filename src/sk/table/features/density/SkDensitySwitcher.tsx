/** Density switcher toolbar control. */
import React from "react";
import { Rows3 } from "lucide-react";
import type { SkTableDensity } from "../../core/types";

export interface SkDensitySwitcherProps {
  enabled?: boolean;
  density: SkTableDensity;
  onChange: (density: SkTableDensity) => void;
  isAr?: boolean;
}

const OPTIONS: Array<{ value: SkTableDensity; labelAr: string; labelEn: string }> = [
  { value: "compact", labelAr: "مضغوط", labelEn: "Compact" },
  { value: "normal", labelAr: "عادي", labelEn: "Normal" },
  { value: "comfortable", labelAr: "مريح", labelEn: "Comfort" },
];

export const SkDensitySwitcher: React.FC<SkDensitySwitcherProps> = ({
  enabled = true,
  density,
  onChange,
  isAr = true,
}) => {
  if (!enabled) return null;

  return (
    <div
      className="flex flex-wrap max-w-full items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200"
      role="group"
      aria-label={isAr ? "كثافة الصفوف" : "Row density"}
    >
      <span className="px-2 text-slate-500 hidden sm:inline-flex items-center" aria-hidden="true">
        <Rows3 className="w-3.5 h-3.5" />
      </span>
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-2.5 py-1 sk-text-xs rounded-md transition-colors whitespace-nowrap ${
            density === opt.value
              ? "bg-white text-slate-900 font-medium shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {isAr ? opt.labelAr : opt.labelEn}
        </button>
      ))}
    </div>
  );
};
