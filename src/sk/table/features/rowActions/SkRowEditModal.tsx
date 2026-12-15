/** Row edit modal enforcing field write permissions and surfacing field/429 errors. */
import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-bold text-slate-900">
            {isAr ? `تعديل السجل #${String(record.id ?? "")}` : `Edit Record #${String(record.id ?? "")}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 max-h-[75dvh] overflow-y-auto">
          {formError && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {formError}
            </div>
          )}

          {editableFields.map((col) => {
            const def = resourceDefinition?.fields[col.key];
            const isReadOnly = def ? def.write === false : false;
            const errMsg = fieldErrors[col.key];
            const val = draft[col.key];

            return (
              <div key={col.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-slate-700">{col.header}</label>
                  {isReadOnly && (
                    <span className="text-[11px] text-slate-400">
                      {isAr ? "للقراءة فقط" : "Read-only"}
                    </span>
                  )}
                </div>

                {def?.options && def.options.length > 0 ? (
                  <select
                    disabled={isReadOnly}
                    value={String(val ?? "")}
                    onChange={(e) => setDraft((prev) => ({ ...prev, [col.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {def.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.label : opt.labelEn ?? opt.label}
                      </option>
                    ))}
                  </select>
                ) : def?.type === "bool" || col.cellType === "boolean" ? (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      disabled={isReadOnly}
                      checked={Boolean(val)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [col.key]: e.target.checked }))}
                    />
                    <span>{isAr ? "مفعّل" : "Enabled"}</span>
                  </label>
                ) : (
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
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md read-only:bg-slate-100 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                )}

                {errMsg && (
                  <p className="text-[11px] text-rose-600">
                    {Array.isArray(errMsg) ? errMsg.join(", ") : errMsg}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || retryAfterSeconds > 0}
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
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
        </form>
      </div>
    </div>
  );
}
