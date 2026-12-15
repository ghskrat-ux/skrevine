/** Export buttons with progress indicator, cancel action, and 429 countdown. */
import React from "react";
import { Download, X } from "lucide-react";
import type { SkExportFormat } from "../../core/types";

export interface SkExportButtonsProps {
  enabled?: boolean;
  formats: SkExportFormat[];
  isExporting: boolean;
  exportedRows: number;
  maxRows: number;
  retryAfterSeconds: number;
  error?: string | null;
  disabled?: boolean;
  onStartExport: (format: SkExportFormat) => void;
  onCancelExport: () => void;
  isAr?: boolean;
}

export const SkExportButtons: React.FC<SkExportButtonsProps> = ({
  enabled = true,
  formats,
  isExporting,
  exportedRows,
  maxRows,
  retryAfterSeconds,
  error,
  disabled = false,
  onStartExport,
  onCancelExport,
  isAr = true,
}) => {
  if (!enabled || formats.length === 0) return null;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 max-w-full">
      {formats.map((fmt) => (
        <button
          key={fmt}
          type="button"
          disabled={disabled || isExporting || retryAfterSeconds > 0}
          onClick={() => onStartExport(fmt)}
          className="sk-touch-target inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span className="uppercase">{fmt}</span>
        </button>
      ))}

      {isExporting && (
        <div className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] bg-sky-50 border border-sky-200 rounded-md text-sky-900">
          <span className="tabular-nums">
            {isAr ? `جارٍ التصدير (${exportedRows}/${maxRows})` : `Exporting (${exportedRows}/${maxRows})`}
          </span>
          <button
            type="button"
            onClick={onCancelExport}
            className="sk-inline-btn inline-flex items-center gap-0.5 text-rose-700 hover:underline font-medium"
          >
            <X className="w-3 h-3" />
            <span>{isAr ? "إلغاء" : "Cancel"}</span>
          </button>
        </div>
      )}

      {retryAfterSeconds > 0 && (
        <span className="text-[11px] text-amber-700 font-medium tabular-nums">
          {isAr ? `انتظر ${retryAfterSeconds}ث` : `Retry in ${retryAfterSeconds}s`}
        </span>
      )}

      {error && !isExporting && (
        <span className="text-[11px] text-rose-700">{error}</span>
      )}
    </div>
  );
};
