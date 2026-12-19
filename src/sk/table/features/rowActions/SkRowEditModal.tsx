/** Fullscreen row edit modal enforcing field write permissions and surfacing field/429 errors. */
import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { skGetMediaFieldComponent, type SkMediaFieldValue } from "../../../media";
import type { SkResourceDefinition, SkResponsiveColumn } from "../../core/types";

export interface SkRowEditModalProps<TData extends Record<string, any> = Record<string, any>> {
  enabled?: boolean;
  record: TData | null;
  columns: SkResponsiveColumn<TData>[];
  resourceDefinition?: SkResourceDefinition | null;
  isSubmitting: boolean;
  fieldErrors: Record<string, string | string[]>;
  formError: string | null;
  retryAfterSeconds: number;
  onSubmit: (values: Partial<TData>) => void;
  onClose: () => void;
  isAr?: boolean;
}

export function SkRowEditModal<TData extends Record<string, any> = Record<string, any>>({
  enabled = true,
  record,
  columns,
  resourceDefinition,
  isSubmitting,
  fieldErrors,
  formError,
  retryAfterSeconds,
  onSubmit,
  onClose,
  isAr = true,
}: SkRowEditModalProps<TData>) {
  const [draft, setDraft] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (record) {
      setDraft({ ...record });
    }
  }, [record]);

  useEffect(() => {
    if (!enabled || !record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled, onClose, record]);

  if (!enabled || !record) return null;

  const editableFields = columns.filter((col) => col.key !== "id");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (retryAfterSeconds > 0 || isSubmitting) return;
    const payload: Record<string, unknown> = {};
    for (const col of editableFields) {
      const def = resourceDefinition?.fields[col.key];
      if (def && def.write === false) continue;
      if (draft[col.key] !== record[col.key]) {
        payload[col.key] = draft[col.key];
      }
    }
    onSubmit(payload as Partial<TData>);
  };

  return (
    <div
      className="sk-modal-backdrop sk-modal-backdrop--fullscreen"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? `تعديل السجل #${String(record.id ?? "")}` : `Edit Record #${String(record.id ?? "")}`}
      onClick={onClose}
    >
      <div
        className="sk-modal-panel sk-modal-panel--fullscreen bg-white dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <h3 className="sk-text-base font-bold text-slate-900 dark:text-slate-100">
            {isAr ? `تعديل السجل #${String(record.id ?? "")}` : `Edit Record #${String(record.id ?? "")}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="sk-touch-target sk-focus-ring inline-flex items-center justify-center p-2 text-slate-500 hover:text-slate-800 dark:text-slate-300 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="sk-modal-body flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-3xl w-full mx-auto space-y-4">
              {formError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 sk-text-xs text-rose-700">
                  {formError}
                </div>
              )}

              {editableFields.map((col) => {
                const def = resourceDefinition?.fields[col.key];
                const isReadOnly = def ? def.write === false : false;
                const errMsg = fieldErrors[col.key];
                const val = draft[col.key];

                return (
                  <div key={col.key} className="space-y-1.5">
                    <div className="flex items-center justify-between sk-text-xs">
                      <label className="font-semibold text-slate-700 dark:text-slate-200">
                        {col.header}
                      </label>
                      {isReadOnly && (
                        <span className="sk-text-xs text-slate-400">
                          {isAr ? "للقراءة فقط" : "Read-only"}
                        </span>
                      )}
                    </div>

                    {(() => {
                      const mediaType = def?.type ?? col.cellType;
                      const MediaField = skGetMediaFieldComponent(mediaType);
                      if (MediaField) {
                        return (
                          <MediaField
                            name={col.key}
                            label={col.header}
                            value={val as SkMediaFieldValue}
                            onChange={(next) => setDraft((prev) => ({ ...prev, [col.key]: next }))}
                            disabled={isSubmitting}
                            readOnly={isReadOnly}
                            required={def?.required}
                            isAr={isAr}
                            options={{
                              accept: def?.accept ?? col.cellOptions?.accept,
                              maxSizeMB: def?.storage?.maxSizeMB ?? col.cellOptions?.storage?.maxSizeMB ?? def?.maxSizeMB ?? col.cellOptions?.maxSizeMB,
                              maxDurationSec: def?.maxDurationSec ?? col.cellOptions?.maxDurationSec,
                              multiple: def?.multiple ?? col.cellOptions?.multiple,
                              facing: def?.facing ?? col.cellOptions?.facing,
                              uploadUrl: def?.storage?.uploadUrl ?? col.cellOptions?.storage?.uploadUrl ?? col.cellOptions?.uploadUrl,
                              storage: def?.storage ?? col.cellOptions?.storage,
                              scan: def?.scan ?? col.cellOptions?.scan,
                              geo: def?.geo ?? col.cellOptions?.geo,
                            }}
                          />
                        );
                      }
                      if (def?.options && def.options.length > 0) {
                        return (
                          <select
                            disabled={isReadOnly}
                            value={String(val ?? "")}
                            onChange={(e) => setDraft((prev) => ({ ...prev, [col.key]: e.target.value }))}
                            className="sk-focus-ring w-full px-3 py-2 sk-text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          >
                            {def.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {isAr ? opt.label : opt.labelEn ?? opt.label}
                              </option>
                            ))}
                          </select>
                        );
                      }
                      if (def?.type === "bool" || col.cellType === "boolean") {
                        return (
                          <label className="inline-flex items-center gap-2 sk-text-xs text-slate-700 dark:text-slate-200">
                            <input
                              type="checkbox"
                              disabled={isReadOnly}
                              checked={Boolean(val)}
                              onChange={(e) => setDraft((prev) => ({ ...prev, [col.key]: e.target.checked }))}
                            />
                            <span>{isAr ? "مفعّل" : "Enabled"}</span>
                          </label>
                        );
                      }
                      return (
                        <input
                          type={def?.type === "int" || def?.type === "decimal" || col.cellType === "number" ? "number" : "text"}
                          readOnly={isReadOnly}
                          disabled={isReadOnly}
                          value={val === undefined || val === null ? "" : String(val)}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [col.key]:
                                def?.type === "int" || def?.type === "decimal" || col.cellType === "number"
                                  ? Number(e.target.value)
                                  : e.target.value,
                            }))
                          }
                          className="sk-focus-ring w-full px-3 py-2 sk-text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg read-only:bg-slate-100 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      );
                    })()}

                    {errMsg && (
                      <p className="sk-text-xs text-rose-600">
                        {Array.isArray(errMsg) ? errMsg.join(", ") : errMsg}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
            <div className="max-w-3xl w-full mx-auto flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="sk-touch-target sk-focus-ring px-4 py-2 sk-text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 rounded-lg hover:bg-slate-50"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || retryAfterSeconds > 0}
                className="sk-touch-target sk-focus-ring px-5 py-2 sk-text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-40"
              >
                {retryAfterSeconds > 0
                  ? isAr
                    ? `انتظر ${retryAfterSeconds}ث`
                    : `Wait ${retryAfterSeconds}s`
                  : isSubmitting
                  ? isAr
                    ? "جارٍ الحفظ..."
                    : "Saving..."
                  : isAr
                  ? "حفظ التعديلات"
                  : "Save"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
