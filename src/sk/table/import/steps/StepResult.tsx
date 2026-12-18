/** Import Step 5: Chunked batch progress, cancellation, per-row OpResult, and retry failed rows. */
import React from "react";
import { useTranslate } from "@refinedev/core";
import { RotateCcw, StopCircle } from "lucide-react";
import type { SkImportExecutionResult } from "../types";

export interface StepResultProps {
  execution: SkImportExecutionResult | null;
  isExecuting: boolean;
  onCancel: () => void;
  onRetryFailed: () => void;
  isAr?: boolean;
}

export const StepResult: React.FC<StepResultProps> = ({
  execution,
  isExecuting,
  onCancel,
  onRetryFailed,
  isAr = true,
}) => {
  const t = useTranslate();
  if (!execution) return null;

  const pct =
    execution.totalOps > 0
      ? Math.round((execution.processedOps / execution.totalOps) * 100)
      : 100;

  return (
    <div className="space-y-3 sk-text-xs">
      <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-800">
            {execution.processedOps} / {execution.totalOps} ({pct}%)
          </span>

          {isExecuting && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>{t("sk.import.cancel", undefined, isAr ? "إيقاف الدفعات" : "Cancel Remaining")}</span>
            </button>
          )}
        </div>

        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-600 transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="text-emerald-700 font-semibold">
            {isAr ? `نجح: ${execution.appliedCount}` : `Applied: ${execution.appliedCount}`}
          </span>
          <span className="text-slate-600">
            {isAr ? `تم تجاهله: ${execution.ignoredCount}` : `Ignored: ${execution.ignoredCount}`}
          </span>
          <span className="text-rose-700 font-semibold">
            {isAr ? `مرفوض: ${execution.rejectedCount}` : `Rejected: ${execution.rejectedCount}`}
          </span>
          {execution.cancelled && (
            <span className="text-amber-700 font-medium">
              {isAr ? "تم إيقاف الدفعات المتبقية" : "Remaining batches cancelled"}
            </span>
          )}
        </div>

        {execution.fatalError && (
          <div className="px-2.5 py-1.5 rounded bg-rose-50 border border-rose-200 text-rose-700">
            {execution.fatalError}
            {execution.retryAfterSeconds > 0 && (
              <span className="ms-1 font-mono">({execution.retryAfterSeconds}s)</span>
            )}
          </div>
        )}
      </div>

      {!isExecuting && execution.rejectedCount > 0 && (
        <button
          type="button"
          onClick={onRetryFailed}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 text-white hover:bg-amber-700 font-medium"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>
            {t("sk.import.retryFailed", undefined, isAr ? "إعادة محاولة الفاشلة فقط" : "Retry Failed Rows")}
          </span>
        </button>
      )}

      {execution.items.length > 0 && (
        <div className="border border-slate-200 rounded-lg max-h-60 overflow-y-auto divide-y divide-slate-100 bg-white">
          {execution.items.slice(0, 200).map((item, idx) => (
            <div
              key={`${item.rowNumber}-${idx}`}
              className="flex items-center justify-between gap-2 px-3 py-1.5 sk-text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-slate-500">#{item.rowNumber}</span>
                <span className="uppercase font-mono text-slate-500">{item.op}</span>
                {item.message && <span className="text-rose-700 truncate">{item.message}</span>}
              </div>
              <span
                className={`font-semibold whitespace-nowrap ${
                  item.status === "applied"
                    ? "text-emerald-700"
                    : item.status === "ignored"
                    ? "text-slate-500"
                    : "text-rose-700"
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
