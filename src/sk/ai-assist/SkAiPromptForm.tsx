/** Copy/paste AI prompt builder modal with batch splitting, sensitive column exclusion, preview, and clipboard copy. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, ClipboardCopy, ShieldAlert, Sparkles, X } from "lucide-react";
import type { SkResourceDefinition, SkResponsiveColumn } from "../table/core/types";
import { skCopyTextToClipboard } from "./clipboard";
import {
  DEFAULT_MAX_AI_CHARS,
  DEFAULT_MAX_AI_ROWS,
  skBuildPrompt,
} from "./skBuildPrompt";
import type { SkAiTaskDef } from "./types";

export interface SkAiPromptFormProps<TData = Record<string, unknown>> {
  isOpen: boolean;
  tasks: SkAiTaskDef<TData>[];
  selectedTaskId?: string;
  onSelectTaskId?: (id: string) => void;
  visibleRows: TData[];
  selectedRows?: TData[];
  columns: SkResponsiveColumn<TData>[];
  resourceDefinition?: SkResourceDefinition | null;
  maxRows?: number;
  maxChars?: number;
  isAr?: boolean;
  onClose: () => void;
  onProceedToPaste: (task: SkAiTaskDef<TData>, targetRows: TData[]) => void;
}

export function SkAiPromptForm<TData = Record<string, unknown>>({
  isOpen,
  tasks,
  selectedTaskId,
  onSelectTaskId,
  visibleRows,
  selectedRows = [],
  columns,
  resourceDefinition,
  maxRows = DEFAULT_MAX_AI_ROWS,
  maxChars = DEFAULT_MAX_AI_CHARS,
  isAr = true,
  onClose,
  onProceedToPaste,
}: SkAiPromptFormProps<TData>) {
  const [internalTaskId, setInternalTaskId] = useState(tasks[0]?.id ?? "");
  const [userPrompt, setUserPrompt] = useState("");
  const [rowScope, setRowScope] = useState<"selected" | "visible">(
    selectedRows.length > 0 ? "selected" : "visible"
  );
  const [batchIdx, setBatchIdx] = useState(0);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "fallback">("idle");
  const previewRef = useRef<HTMLTextAreaElement | null>(null);

  const sensitiveSet = useMemo(() => {
    const set = new Set<string>(resourceDefinition?.sensitiveFields ?? []);
    for (const col of columns) {
      if (col.sensitive) set.add(col.key);
      const def = resourceDefinition?.fields[col.key];
      if (def?.sensitive || def?.read === false) set.add(col.key);
    }
    return set;
  }, [columns, resourceDefinition]);

  const nonSensitiveColKeys = useMemo(
    () => columns.filter((c) => c.key !== "id" && !sensitiveSet.has(c.key)).map((c) => c.key),
    [columns, sensitiveSet]
  );

  const [selectedColKeys, setSelectedColKeys] = useState<string[]>(nonSensitiveColKeys);

  useEffect(() => {
    if (isOpen) {
      setRowScope(selectedRows.length > 0 ? "selected" : "visible");
      setSelectedColKeys((prev) =>
        prev.length > 0
          ? prev.filter((k) => nonSensitiveColKeys.includes(k))
          : nonSensitiveColKeys
      );
      setBatchIdx(0);
      setCopyStatus("idle");
    }
  }, [isOpen, nonSensitiveColKeys, selectedRows.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const activeTaskId = selectedTaskId ?? internalTaskId;
  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0];
  const targetRows = rowScope === "selected" && selectedRows.length > 0 ? selectedRows : visibleRows;

  const batches = useMemo(() => {
    if (!activeTask || targetRows.length === 0) return [];
    return skBuildPrompt({
      task: activeTask,
      userPrompt,
      rows: targetRows,
      columns,
      selectedColumnKeys: selectedColKeys,
      resourceDefinition,
      maxRows,
      maxChars,
      isAr,
    });
  }, [activeTask, columns, isAr, maxChars, maxRows, resourceDefinition, selectedColKeys, targetRows, userPrompt]);

  const safeBatchIdx = batches.length > 0 ? Math.min(batchIdx, batches.length - 1) : 0;
  const activeBatch = batches[safeBatchIdx];

  if (!isOpen || !activeTask) return null;

  const toggleCol = (key: string) => {
    setSelectedColKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
    setBatchIdx(0);
  };

  const handleCopy = async () => {
    if (!activeBatch) return;
    const ok = await skCopyTextToClipboard(activeBatch.prompt);
    if (ok) {
      setCopyStatus("copied");
      window.setTimeout(() => setCopyStatus("idle"), 2500);
    } else {
      previewRef.current?.focus();
      previewRef.current?.select();
      setCopyStatus("fallback");
    }
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "الاستعانة بالذكاء الاصطناعي" : "AI Assist Prompt"}
      className="sk-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="sk-modal-panel w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-300 shrink-0" aria-hidden="true" />
            <h3 className="sk-text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {isAr ? "تجهيز رسالة الذكاء الاصطناعي (نسخ / لصق)" : "Prepare AI Prompt (Copy / Paste)"}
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
          {/* Task selector */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              {isAr ? "الوظيفة المطلوبة" : "Task"}
            </label>
            <select
              value={activeTask.id}
              onChange={(e) => {
                const next = e.target.value;
                setInternalTaskId(next);
                onSelectTaskId?.(next);
                setBatchIdx(0);
                setCopyStatus("idle");
              }}
              className="sk-focus-ring w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 sk-text-sm"
            >
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {isAr ? task.label : task.labelEn ?? task.label}
                  {task.source === "server" ? (isAr ? " (خادم)" : " (server)") : ""}
                </option>
              ))}
            </select>
            {(activeTask.description || activeTask.descriptionEn) && (
              <p className="text-slate-500 dark:text-slate-400">
                {isAr ? activeTask.description : activeTask.descriptionEn ?? activeTask.description}
              </p>
            )}
          </div>

          {/* User instructions */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              {isAr ? "توجيه إضافي للمساعد (اختياري)" : "User instruction (optional)"}
            </label>
            <textarea
              rows={2}
              value={userPrompt}
              onChange={(e) => {
                setUserPrompt(e.target.value);
                setBatchIdx(0);
              }}
              placeholder={
                isAr
                  ? "مثال: ترجم العنوان للإنجليزية أو صنّف الحالات حسب الأولوية..."
                  : "e.g., Translate titles to English or classify statuses..."
              }
              className="sk-focus-ring w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 sk-text-sm"
            />
          </div>

          {/* Row scope */}
          <div className="space-y-1">
            <span className="block font-semibold text-slate-700 dark:text-slate-200">
              {isAr ? "الصفوف المرسلة" : "Rows to include"}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={selectedRows.length === 0}
                onClick={() => {
                  setRowScope("selected");
                  setBatchIdx(0);
                }}
                className={`sk-touch-target sk-focus-ring min-h-[44px] px-3 py-1.5 rounded-lg border font-medium disabled:opacity-40 ${
                  rowScope === "selected" && selectedRows.length > 0
                    ? "border-violet-500 bg-violet-50 dark:bg-violet-950/60 text-violet-900 dark:text-violet-100"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                }`}
              >
                {isAr ? `الصفوف المحددة (${selectedRows.length})` : `Selected rows (${selectedRows.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRowScope("visible");
                  setBatchIdx(0);
                }}
                className={`sk-touch-target sk-focus-ring min-h-[44px] px-3 py-1.5 rounded-lg border font-medium ${
                  rowScope === "visible" || selectedRows.length === 0
                    ? "border-violet-500 bg-violet-50 dark:bg-violet-950/60 text-violet-900 dark:text-violet-100"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                }`}
              >
                {isAr ? `الصفوف الظاهرة (${visibleRows.length})` : `Visible rows (${visibleRows.length})`}
              </button>
            </div>
          </div>

          {/* Column picker */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {isAr ? "الأعمدة المسموح بمشاركتها (يُستبعد الحساس تلقائياً)" : "Columns to share (sensitive excluded automatically)"}
              </span>
              {sensitiveSet.size > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isAr
                      ? `تم استبعاد ${sensitiveSet.size} عمود حساس`
                      : `${sensitiveSet.size} sensitive column(s) excluded`}
                  </span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {columns
                .filter((c) => c.key !== "id" && !sensitiveSet.has(c.key))
                .map((col) => {
                  const checked = selectedColKeys.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-md border cursor-pointer ${
                        checked
                          ? "border-violet-400 bg-violet-50 dark:bg-violet-950/50 text-violet-900 dark:text-violet-100"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCol(col.key)}
                        className="rounded border-slate-300 text-violet-600"
                      />
                      <span>{col.header}</span>
                    </label>
                  );
                })}
            </div>
          </div>

          {/* Batch switcher when split */}
          {batches.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40">
              <span className="font-medium text-amber-900 dark:text-amber-100 me-1">
                {isAr
                  ? `تم تقسيم البيانات إلى ${batches.length} دفعات لتجاوز الحد:`
                  : `Split into ${batches.length} batches due to limits:`}
              </span>
              {batches.map((b, i) => (
                <button
                  key={b.index}
                  type="button"
                  onClick={() => {
                    setBatchIdx(i);
                    setCopyStatus("idle");
                  }}
                  className={`sk-touch-target sk-focus-ring min-h-[36px] px-2.5 py-1 rounded border font-mono tabular-nums ${
                    i === safeBatchIdx
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-700"
                  }`}
                >
                  {b.index}/{b.total}
                </button>
              ))}
            </div>
          )}

          {/* Full preview */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-semibold text-slate-700 dark:text-slate-200">
                {isAr ? "معاينة كاملة للرسالة التي ستُنسخ" : "Full preview of message to copy"}
              </label>
              {activeBatch && (
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {isAr
                    ? `${activeBatch.rowCount} صف · ${activeBatch.charCount} حرف`
                    : `${activeBatch.rowCount} rows · ${activeBatch.charCount} chars`}
                </span>
              )}
            </div>
            <textarea
              ref={previewRef}
              readOnly
              value={activeBatch?.prompt ?? ""}
              rows={8}
              dir="auto"
              aria-label={isAr ? "معاينة الرسالة" : "Prompt preview"}
              className="sk-focus-ring w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-mono sk-text-xs leading-relaxed"
            />
          </div>

          {copyStatus === "copied" && (
            <div role="status" className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? "تم نسخ الرسالة بنجاح. الصقها في مساعد الذكاء الاصطناعي ثم عُد للصق الرد." : "Prompt copied. Paste it into your AI assistant, then return to paste the reply."}</span>
            </div>
          )}
          {copyStatus === "fallback" && (
            <div role="status" className="text-amber-700 dark:text-amber-300">
              {isAr ? "تم تحديد النص — اضغط Ctrl+C / نسخ يدوياً." : "Text selected — press Ctrl+C / Copy manually."}
            </div>
          )}
        </div>

        {/* Fixed bottom actions */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <button
            type="button"
            disabled={!activeBatch}
            onClick={() => void handleCopy()}
            className="sk-touch-target sk-focus-ring flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-violet-600 text-white sk-text-xs font-semibold hover:bg-violet-700 disabled:opacity-50"
          >
            {copyStatus === "copied" ? (
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ClipboardCopy className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copyStatus === "copied"
                ? isAr
                  ? "تم النسخ"
                  : "Copied"
                : isAr
                ? "نسخ الرسالة"
                : "Copy Prompt"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onProceedToPaste(activeTask, targetRows)}
            className="sk-touch-target sk-focus-ring flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 sk-text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <span>{isAr ? "لصق رد الوكيل" : "Paste AI Reply"}</span>
            <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" && document.body
    ? createPortal(content, document.body)
    : content;
}
