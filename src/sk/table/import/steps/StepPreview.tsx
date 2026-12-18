/** Import Step 4: Classified preview with status counts, cell diffs on update, and rejected CSV export. */
import React, { useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Download } from "lucide-react";
import type { SkImportPreviewSummary, SkImportRowStatus } from "../types";

export interface StepPreviewProps {
  preview: SkImportPreviewSummary | null;
  isPreparing: boolean;
  previewError: string | null;
  onDownloadRejected: () => void;
  isAr?: boolean;
}

const STATUS_BADGE: Record<SkImportRowStatus, string> = {
  new: "bg-emerald-50 text-emerald-800 border-emerald-200",
  update: "bg-sky-50 text-sky-800 border-sky-200",
  skip: "bg-slate-100 text-slate-600 border-slate-200",
  error: "bg-rose-50 text-rose-800 border-rose-200",
  conflict: "bg-amber-50 text-amber-800 border-amber-200",
};

export const StepPreview: React.FC<StepPreviewProps> = ({
  preview,
  isPreparing,
  previewError,
  onDownloadRejected,
  isAr = true,
}) => {
  const t = useTranslate();
  const [filterStatus, setFilterStatus] = useState<SkImportRowStatus | "all">("all");

  if (isPreparing) {
    return (
      <div className="py-10 text-center sk-text-xs text-slate-500">
        {isAr ? "جارٍ فحص التطابق والتحقق من الصفوف..." : "Validating and matching rows..."}
      </div>
    );
  }

  if (previewError) {
    return (
      <div className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 sk-text-xs text-rose-700">
        {previewError}
      </div>
    );
  }

  if (!preview) return null;

  const rejectedCount = preview.counts.error + preview.counts.conflict;
  const visibleRows =
    filterStatus === "all"
      ? preview.rows
      : preview.rows.filter((r) => r.status === filterStatus);

  const statuses: SkImportRowStatus[] = ["new", "update", "skip", "error", "conflict"];

  return (
    <div className="space-y-3 sk-text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterStatus("all")}
            className={`px-2 py-1 rounded-md border font-medium ${
              filterStatus === "all"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            {isAr ? `الكل (${preview.total})` : `All (${preview.total})`}
          </button>

          {statuses.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-2 py-1 rounded-md border font-medium ${STATUS_BADGE[st]} ${
                filterStatus === st ? "ring-1 ring-slate-700" : ""
              }`}
            >
              {t(`sk.import.status.${st}`, undefined, st)} ({preview.counts[st]})
            </button>
          ))}
        </div>

        {rejectedCount > 0 && (
          <button
            type="button"
            onClick={onDownloadRejected}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {t("sk.import.downloadRejected", undefined, isAr ? "تنزيل الصفوف المرفوضة (CSV)" : "Download Rejected Rows (CSV)")}
            </span>
          </button>
        )}
      </div>

      <div className="border border-slate-200 rounded-lg overflow-hidden max-h-72 overflow-y-auto">
        <table className="w-full text-start border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 sk-text-xs text-slate-600">
            <tr>
              <th className="px-2.5 py-2 text-start font-semibold">#</th>
              <th className="px-2.5 py-2 text-start font-semibold">
                {isAr ? "الحالة" : "Status"}
              </th>
              <th className="px-2.5 py-2 text-start font-semibold">
                {isAr ? "التفاصيل / الفروقات" : "Details / Diffs"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {visibleRows.slice(0, 200).map((row) => (
              <tr key={row.rowNumber} className="align-top">
                <td className="px-2.5 py-2 font-mono text-slate-500 whitespace-nowrap">
                  {row.rowNumber}
                </td>
                <td className="px-2.5 py-2 whitespace-nowrap">
                  <span
                    className={`inline-block px-2 py-0.5 rounded border sk-text-xs font-medium ${STATUS_BADGE[row.status]}`}
                  >
                    {t(`sk.import.status.${row.status}`, undefined, row.status)}
                  </span>
                </td>
                <td className="px-2.5 py-2 space-y-1">
                  {row.status === "update" && row.diffs.length > 0 && (
                    <div className="space-y-0.5">
                      {row.diffs.map((d) => (
                        <div key={d.field} className="sk-text-xs">
                          <span className="font-semibold text-slate-700">{d.label}:</span>{" "}
                          <span className="line-through text-rose-600">
                            {d.oldValue === undefined || d.oldValue === null ? "∅" : String(d.oldValue)}
                          </span>{" "}
                          <span className="text-slate-400">←</span>{" "}
                          <span className="text-emerald-700 font-medium">
                            {d.newValue === undefined || d.newValue === null ? "∅" : String(d.newValue)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {row.status === "new" && (
                    <div className="sk-text-xs text-slate-700">
                      {Object.entries(row.coercedValues)
                        .slice(0, 3)
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join(" | ")}
                    </div>
                  )}

                  {(row.errors.length > 0 || row.reason) && (
                    <div className="sk-text-xs text-slate-600">
                      {row.errors.length > 0 ? row.errors.join(" | ") : row.reason}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
