/** AI response wizard: paste -> extract/validate -> editable review diff (cards on mobile) -> confirm -> /batch apply. */
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { SkResourceDefinition, SkResponsiveColumn } from "../table/core/types";
import { skCopyTextToClipboard } from "./clipboard";
import { skApplyAiResult } from "./skApplyAiResult";
import { skValidateAiResult } from "./skValidateAiResult";
import type {
  SkAiApplyResult,
  SkAiReviewRow,
  SkAiReviewRowStatus,
  SkAiTaskDef,
  SkAiValidationResult,
} from "./types";

export interface SkAiResponseWizardProps<TData = Record<string, unknown>> {
  isOpen: boolean;
  task: SkAiTaskDef<TData>;
  existingRows: TData[];
  columns: SkResponsiveColumn<TData>[];
  resource?: string;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  resourceDefinition?: SkResourceDefinition | null;
  allowedWritableFields?: string[];
  canCreate?: boolean;
  canUpdate?: boolean;
  isAr?: boolean;
  onLocalApply?: (ops: {
    create: Record<string, unknown>[];
    update: Array<{ id: string | number } & Record<string, unknown>>;
  }) => Promise<SkAiApplyResult | void> | SkAiApplyResult | void;
  onApplied?: (result: SkAiApplyResult) => void;
  onBackToPrompt?: () => void;
  onClose: () => void;
}

const STATUS_BADGES: Record<SkAiReviewRowStatus, { ar: string; en: string; cls: string }> = {
  new: {
    ar: "جديد",
    en: "New",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800",
  },
  update: {
    ar: "تعديل",
    en: "Update",
    cls: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800",
  },
  unchanged: {
    ar: "بلا تغيير",
    en: "Unchanged",
    cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  },
  error: {
    ar: "خطأ",
    en: "Error",
    cls: "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800",
  },
};

function formatRawText(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (typeof val === "object") {
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

export function SkAiResponseWizard<TData = Record<string, unknown>>({
  isOpen,
  task,
  existingRows,
  columns,
  resource,
  apiUrl = "/api",
  getHeaders,
  resourceDefinition,
  allowedWritableFields,
  canCreate = true,
  canUpdate = true,
  isAr = true,
  onLocalApply,
  onApplied,
  onBackToPrompt,
  onClose,
}: SkAiResponseWizardProps<TData>) {
  const [step, setStep] = useState<"paste" | "review" | "result">("paste");
  const [rawReply, setRawReply] = useState("");
  const [validation, setValidation] = useState<SkAiValidationResult<TData> | null>(null);
  const [reviewRows, setReviewRows] = useState<SkAiReviewRow<TData>[]>([]);
  const [excludedCols, setExcludedCols] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applyResult, setApplyResult] = useState<SkAiApplyResult | null>(null);
  const [copiedRepair, setCopiedRepair] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const colMap = useMemo(() => new Map(columns.map((c) => [c.key, c])), [columns]);

  const proposedFields = useMemo(() => {
    const set = new Set<string>();
    for (const r of reviewRows) {
      for (const k of Object.keys(r.proposed)) {
        if (k !== "id") set.add(k);
      }
    }
    return Array.from(set);
  }, [reviewRows]);

  const actionableRows = useMemo(
    () =>
      reviewRows.filter(
        (r) => !r.excluded && (r.status === "new" || r.status === "update")
      ),
    [reviewRows]
  );

  if (!isOpen) return null;

  const handleAnalyze = () => {
    const res = skValidateAiResult({
      rawInput: rawReply,
      task,
      existingRows,
      columns,
      resourceDefinition,
      allowedWritableFields,
      canCreate,
      canUpdate,
      isAr,
    });
    setValidation(res);
    setReviewRows(res.rows);
    setExcludedCols([]);
    setConfirming(false);
    setApplyError(null);
    setStep("review");
  };

  const handleEditCell = (rowKey: string, field: string, nextVal: string) => {
    setReviewRows((prev) =>
      prev.map((row) => {
        if (row.key !== rowKey) return row;
        const proposed = { ...row.proposed, [field]: nextVal };
        const changedFields = new Set(row.changedFields);
        const origVal = row.original ? (row.original as Record<string, unknown>)[field] : undefined;
        if (row.status === "new" || formatRawText(origVal) !== nextVal) {
          changedFields.add(field);
        } else {
          changedFields.delete(field);
        }
        return {
          ...row,
          proposed,
          changedFields: Array.from(changedFields),
        };
      })
    );
  };

  const toggleRowExcluded = (rowKey: string) => {
    setReviewRows((prev) =>
      prev.map((r) => (r.key === rowKey ? { ...r, excluded: !r.excluded } : r))
    );
  };

  const toggleColExcluded = (field: string) => {
    setExcludedCols((prev) =>
      prev.includes(field) ? prev.filter((k) => k !== field) : [...prev, field]
    );
  };

  const handleCopyRepair = async () => {
    if (!validation?.repairPrompt) return;
    const ok = await skCopyTextToClipboard(validation.repairPrompt);
    if (ok) {
      setCopiedRepair(true);
      window.setTimeout(() => setCopiedRepair(false), 2500);
    }
  };

  const executeApply = async (rowsToApply: SkAiReviewRow<TData>[]) => {
    setApplying(true);
    setApplyError(null);
    try {
      const result = await skApplyAiResult({
        resource,
        apiUrl,
        getHeaders,
        rows: rowsToApply,
        excludedColumns: excludedCols,
        resourceDefinition,
        onLocalApply,
      });
      setApplyResult(result);
      setConfirming(false);
      setStep("result");
      onApplied?.(result);
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : String(err));
    } finally {
      setApplying(false);
    }
  };

  const handleRetryRejected = () => {
    if (!applyResult || applyResult.rejected.length === 0) return;
    const failedIds = new Set(applyResult.rejected.map((r) => String(r.id ?? "")));
    const failedRows = actionableRows.filter((r) => r.id !== undefined && failedIds.has(String(r.id)));
    if (failedRows.length > 0) {
      void executeApply(failedRows);
    }
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "مراجعة رد الذكاء الاصطناعي" : "Review AI Response"}
      className="sk-modal-backdrop sk-modal-backdrop--fullscreen"
      onClick={onClose}
    >
      <div
        className="sk-modal-panel sk-modal-panel--fullscreen bg-white dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-300 shrink-0" aria-hidden="true" />
            <h3 className="sk-text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {isAr
                ? `معالج رد الذكاء الاصطناعي — ${task.label}`
                : `AI Response Wizard — ${task.labelEn ?? task.label}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="sk-touch-target sk-focus-ring inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="sk-modal-body flex-1 overflow-y-auto p-4 space-y-4 sk-text-xs">
          {step === "paste" && (
            <div className="max-w-3xl w-full mx-auto space-y-3">
              <p className="text-slate-600 dark:text-slate-300">
                {isAr
                  ? "الصق رد الذكاء الاصطناعي هنا (حتى لو احتوى أسوار markdown أو نصاً قبل/بعد JSON). لن يُنفَّذ أي تعديل قبل المراجعة والتأكيد."
                  : "Paste the AI assistant reply here (markdown fences and surrounding prose are handled automatically). Nothing executes before your review and confirmation."}
              </p>
              <textarea
                rows={12}
                value={rawReply}
                onChange={(e) => setRawReply(e.target.value)}
                dir="auto"
                placeholder='[{"id": 1, "title": "..."}]'
                aria-label={isAr ? "رد الذكاء الاصطناعي" : "AI response JSON"}
                className="sk-focus-ring w-full p-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono sk-text-xs"
              />
            </div>
          )}

          {step === "review" && validation && (
            <div className="space-y-4">
              {/* Summary pills */}
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium tabular-nums">
                  {isAr ? `الإجمالي: ${validation.summary.total}` : `Total: ${validation.summary.total}`}
                </span>
                <span className="px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 font-medium tabular-nums">
                  {isAr ? `جديد: ${validation.summary.newCount}` : `New: ${validation.summary.newCount}`}
                </span>
                <span className="px-2.5 py-1 rounded-md border border-sky-200 bg-sky-50 text-sky-800 font-medium tabular-nums">
                  {isAr ? `تعديل: ${validation.summary.updateCount}` : `Update: ${validation.summary.updateCount}`}
                </span>
                <span className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-100 text-slate-600 font-medium tabular-nums">
                  {isAr ? `بلا تغيير: ${validation.summary.unchangedCount}` : `Unchanged: ${validation.summary.unchangedCount}`}
                </span>
                {validation.summary.errorCount > 0 && (
                  <span className="px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50 text-rose-800 font-medium tabular-nums">
                    {isAr ? `أخطاء: ${validation.summary.errorCount}` : `Errors: ${validation.summary.errorCount}`}
                  </span>
                )}
              </div>

              {/* Validation errors + ready-to-copy repair prompt */}
              {validation.issues.length > 0 && (
                <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-rose-900 dark:text-rose-100">
                      <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isAr
                          ? `تم رصد ${validation.issues.length} ملاحظة/خطأ في التحقق`
                          : `${validation.issues.length} validation error(s) found`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyRepair()}
                      className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-rose-800 dark:text-rose-200 font-medium hover:bg-rose-100"
                    >
                      {copiedRepair ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                      <span>
                        {copiedRepair
                          ? isAr
                            ? "تم نسخ رسالة الإصلاح"
                            : "Repair prompt copied"
                          : isAr
                          ? "نسخ رسالة الإصلاح"
                          : "Copy repair prompt"}
                      </span>
                    </button>
                  </div>

                  <ul className="space-y-1 text-rose-800 dark:text-rose-200 list-disc ps-5">
                    {validation.issues.slice(0, 12).map((issue, idx) => (
                      <li key={`${issue.code}-${idx}`} className="break-words">
                        {isAr ? `صف #${issue.rowIndex + 1}` : `Row #${issue.rowIndex + 1}`}
                        {issue.id !== undefined ? ` (id=${String(issue.id)})` : ""}
                        {issue.field ? ` [${issue.field}]` : ""}: {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Column exclusion toggles */}
              {proposedFields.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 me-1">
                    {isAr ? "الأعمدة المطبّقة:" : "Columns to apply:"}
                  </span>
                  {proposedFields.map((field) => {
                    const excluded = excludedCols.includes(field);
                    return (
                      <label
                        key={field}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border cursor-pointer ${
                          excluded
                            ? "border-slate-200 bg-slate-100 text-slate-400 line-through"
                            : "border-sky-300 bg-sky-50 text-sky-900 dark:bg-sky-950/50 dark:text-sky-100 dark:border-sky-800"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={!excluded}
                          onChange={() => toggleColExcluded(field)}
                          className="rounded border-slate-300 text-sky-600"
                        />
                        <span>{colMap.get(field)?.header ?? field}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Review rows: cards on small screens, table on md+ */}
              {reviewRows.length > 0 && (
                <>
                  {/* Mobile cards view */}
                  <div className="md:hidden space-y-2.5">
                    {reviewRows.map((row) => {
                      const badge = STATUS_BADGES[row.status];
                      const activeFields = proposedFields.filter((f) => !excludedCols.includes(f));
                      return (
                        <div
                          key={row.key}
                          className={`p-3 rounded-lg border space-y-2 ${
                            row.excluded
                              ? "opacity-60 border-slate-200 bg-slate-50 dark:bg-slate-900"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                              <input
                                type="checkbox"
                                disabled={row.status === "error" || row.status === "unchanged"}
                                checked={!row.excluded && row.status !== "error"}
                                onChange={() => toggleRowExcluded(row.key)}
                              />
                              <span>
                                {row.id !== undefined
                                  ? `#${String(row.id)}`
                                  : isAr
                                  ? `صف جديد ${row.rowIndex + 1}`
                                  : `New #${row.rowIndex + 1}`}
                              </span>
                            </label>
                            <span className={`px-2 py-0.5 rounded border font-medium ${badge.cls}`}>
                              {isAr ? badge.ar : badge.en}
                            </span>
                          </div>

                          {activeFields.map((field) => {
                            const orig = row.original ? (row.original as Record<string, unknown>)[field] : undefined;
                            const proposedVal = row.proposed[field];
                            return (
                              <div key={field} className="space-y-1 border-t border-slate-100 dark:border-slate-700 pt-1.5">
                                <div className="font-semibold text-slate-600 dark:text-slate-300">
                                  {colMap.get(field)?.header ?? field}
                                </div>
                                {row.original && (
                                  <div className="text-slate-400 line-through break-words">
                                    {formatRawText(orig) || "—"}
                                  </div>
                                )}
                                <input
                                  type="text"
                                  disabled={row.status === "error"}
                                  value={formatRawText(proposedVal)}
                                  onChange={(e) => handleEditCell(row.key, field, e.target.value)}
                                  className="sk-focus-ring w-full min-h-[44px] px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 sk-text-sm"
                                />
                              </div>
                            );
                          })}

                          {row.errors.length > 0 && (
                            <div className="text-rose-700 dark:text-rose-300 space-y-0.5">
                              {row.errors.map((e, i) => (
                                <div key={i}>• {e.message}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop diff table */}
                  <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full border-collapse sk-text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="p-2 text-start">{isAr ? "تضمين" : "Apply"}</th>
                          <th className="p-2 text-start">ID</th>
                          <th className="p-2 text-start">{isAr ? "الحالة" : "Status"}</th>
                          {proposedFields
                            .filter((f) => !excludedCols.includes(f))
                            .map((field) => (
                              <th key={field} className="p-2 text-start">
                                {colMap.get(field)?.header ?? field}
                              </th>
                            ))}
                          <th className="p-2 text-start">{isAr ? "الأخطاء" : "Errors"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {reviewRows.map((row) => {
                          const badge = STATUS_BADGES[row.status];
                          return (
                            <tr key={row.key} className={row.excluded ? "opacity-55" : ""}>
                              <td className="p-2">
                                <input
                                  type="checkbox"
                                  disabled={row.status === "error" || row.status === "unchanged"}
                                  checked={!row.excluded && row.status !== "error"}
                                  onChange={() => toggleRowExcluded(row.key)}
                                />
                              </td>
                              <td className="p-2 font-mono tabular-nums whitespace-nowrap">
                                {row.id !== undefined ? String(row.id) : isAr ? "جديد" : "NEW"}
                              </td>
                              <td className="p-2">
                                <span className={`inline-flex px-2 py-0.5 rounded border whitespace-nowrap ${badge.cls}`}>
                                  {isAr ? badge.ar : badge.en}
                                </span>
                              </td>
                              {proposedFields
                                .filter((f) => !excludedCols.includes(f))
                                .map((field) => {
                                  const orig = row.original
                                    ? (row.original as Record<string, unknown>)[field]
                                    : undefined;
                                  const val = row.proposed[field];
                                  return (
                                    <td key={field} className="p-2 align-top min-w-[160px] space-y-1">
                                      {row.original && (
                                        <div className="text-slate-400 line-through break-words">
                                          {formatRawText(orig) || "—"}
                                        </div>
                                      )}
                                      <input
                                        type="text"
                                        disabled={row.status === "error"}
                                        value={formatRawText(val)}
                                        onChange={(e) => handleEditCell(row.key, field, e.target.value)}
                                        className="sk-focus-ring w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                                      />
                                    </td>
                                  );
                                })}
                              <td className="p-2 text-rose-700 dark:text-rose-300 min-w-[140px]">
                                {row.errors.length > 0
                                  ? row.errors.map((e) => e.message).join(" | ")
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {applyError && (
                <div role="alert" className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-800">
                  {applyError}
                </div>
              )}

              {confirming && (
                <div className="p-3 rounded-lg border border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/50 space-y-2">
                  <p className="font-semibold text-violet-900 dark:text-violet-100">
                    {isAr
                      ? `سيتم تنفيذ تغييرات على ${actionableRows.length} سجل عبر /batch (${actionableRows.filter((r) => r.status === "new").length} جديد، ${actionableRows.filter((r) => r.status === "update").length} تعديل). هل تريد المتابعة؟`
                      : `This will apply ${actionableRows.length} record(s) via /batch (${actionableRows.filter((r) => r.status === "new").length} create, ${actionableRows.filter((r) => r.status === "update").length} update). Proceed?`}
                  </p>
                </div>
              )}
            </div>
          )}

          {step === "result" && applyResult && (
            <div className="max-w-2xl mx-auto space-y-3">
              <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="font-semibold">
                  {isAr
                    ? `تم تطبيق ${applyResult.applied.length}، تجاهل ${applyResult.ignored.length}، رفض ${applyResult.rejected.length}`
                    : `Applied ${applyResult.applied.length}, ignored ${applyResult.ignored.length}, rejected ${applyResult.rejected.length}`}
                </span>
              </div>

              {applyResult.rejected.length > 0 && (
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 space-y-2">
                  <ul className="list-disc ps-5 space-y-1">
                    {applyResult.rejected.map((r) => (
                      <li key={r.key}>
                        {r.id !== undefined ? `#${String(r.id)}: ` : ""}
                        {r.message ?? (isAr ? "تم الرفض" : "Rejected")}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={applying}
                    onClick={handleRetryRejected}
                    className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-rose-800 font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAr ? "إعادة محاولة الفاشل" : "Retry failed"}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              if (step === "review") {
                setStep("paste");
                setConfirming(false);
              } else if (onBackToPrompt) {
                onBackToPrompt();
              } else {
                onClose();
              }
            }}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 sk-text-xs font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>
              {step === "review"
                ? isAr
                  ? "تعديل الرد"
                  : "Edit reply"
                : onBackToPrompt
                ? isAr
                  ? "رجوع للرسالة"
                  : "Back to prompt"
                : isAr
                ? "إلغاء"
                : "Cancel"}
            </span>
          </button>

          <div className="flex items-center gap-2">
            {step === "paste" && (
              <button
                type="button"
                disabled={!rawReply.trim()}
                onClick={handleAnalyze}
                className="sk-touch-target sk-focus-ring min-h-[44px] px-5 py-2 rounded-lg bg-violet-600 text-white sk-text-xs font-semibold hover:bg-violet-700 disabled:opacity-50"
              >
                {isAr ? "تحليل ومراجعة" : "Analyze & Review"}
              </button>
            )}

            {step === "review" && !confirming && (
              <button
                type="button"
                disabled={actionableRows.length === 0}
                onClick={() => setConfirming(true)}
                className="sk-touch-target sk-focus-ring min-h-[44px] px-5 py-2 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold hover:bg-sky-700 disabled:opacity-50"
              >
                {isAr
                  ? `متابعة للتأكيد (${actionableRows.length})`
                  : `Continue to Confirm (${actionableRows.length})`}
              </button>
            )}

            {step === "review" && confirming && (
              <>
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => setConfirming(false)}
                  className="sk-touch-target sk-focus-ring min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 sk-text-xs font-medium"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={applying || actionableRows.length === 0}
                  onClick={() => void executeApply(actionableRows)}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-lg bg-emerald-600 text-white sk-text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {applying && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>{isAr ? "تأكيد التنفيذ" : "Confirm Apply"}</span>
                </button>
              </>
            )}

            {step === "result" && (
              <button
                type="button"
                onClick={onClose}
                className="sk-touch-target sk-focus-ring min-h-[44px] px-5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 sk-text-xs font-semibold"
              >
                {isAr ? "إغلاق" : "Done"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" && document.body
    ? createPortal(content, document.body)
    : content;
}
