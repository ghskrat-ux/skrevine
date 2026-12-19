/** Create record modal omitting read-only fields and surfacing field/429 errors. */
import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { skGetMediaFieldComponent, type SkMediaFieldValue } from "../../../media";
import type { SkResourceDefinition, SkResponsiveColumn } from "../../core/types";

export interface SkCreateModalProps<TData extends Record<string, any> = Record<string, any>> {
  enabled?: boolean;
  isOpen: boolean;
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

export function SkCreateModal<TData extends Record<string, any> = Record<string, any>>({
  enabled = true,
  isOpen,
  columns,
  resourceDefinition,
  isSubmitting,
  fieldErrors,
  formError,
  retryAfterSeconds,
  onSubmit,
  onClose,
  isAr = true,
}: SkCreateModalProps<TData>) {
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const initial: Record<string, unknown> = {};
      columns.forEach((col) => {
        const def = resourceDefinition?.fields[col.key];
        if (def?.options && def.options.length > 0) {
          initial[col.key] = def.options[0].value;
        } else if (def?.type === "bool" || col.cellType === "boolean") {
          initial[col.key] = false;
        }
      });
      setDraft(initial);
    }
    wasOpenRef.current = isOpen;
  }, [columns, isOpen, resourceDefinition]);

  useEffect(() => {
    if (!enabled || !isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled, isOpen, onClose]);

  if (!enabled || !isOpen) return null;

  const writableFields = columns.filter((col) => {
    if (col.key === "id" || col.key === "createdAt") return false;
    const def = resourceDefinition?.fields[col.key];
    return def ? def.write !== false : true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (retryAfterSeconds > 0 || isSubmitting) return;
    const payload: Record<string, unknown> = {};
    for (const col of writableFields) {
      const val = draft[col.key];
      if (val !== undefined && val !== "") {
        payload[col.key] = val;
      }
    }
    onSubmit(payload as Partial<TData>);
  };

  return (
    <div
      className="sk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "إنشاء سجل جديد" : "Create New Record"}
      onClick={onClose}
    >
      <div
        className="sk-modal-panel w-full max-w-lg rounded-xl border border-slate-200 bg-white dark:bg-slate-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <h3 className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
            {isAr ? "إنشاء سجل جديد" : "Create New Record"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="sk-touch-target sk-focus-ring p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="sk-modal-body p-4 space-y-3 overflow-y-auto flex-1">
          {formError && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 sk-text-xs text-rose-700">
              {formError}
            </div>
          )}

          {writableFields.map((col) => {
            const def = resourceDefinition?.fields[col.key];
            const errMsg = fieldErrors[col.key];
            const val = draft[col.key];

            return (
              <div key={col.key} className="space-y-1">
                <label className="block sk-text-xs font-semibold text-slate-700">
                  {col.header}
                  {def?.required && <span className="text-rose-600 ms-1">*</span>}
                </label>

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
                        value={String(val ?? "")}
                        onChange={(e) => setDraft((prev) => ({ ...prev, [col.key]: e.target.value }))}
                        className="w-full px-2.5 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md"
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
                      <label className="inline-flex items-center gap-2 sk-text-xs text-slate-700">
                        <input
                          type="checkbox"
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
                      className="w-full px-2.5 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md"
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

          <div className="shrink-0 flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="sk-touch-target sk-focus-ring px-3 py-1.5 sk-text-xs font-medium text-slate-600 border border-slate-200 bg-white rounded-md hover:bg-slate-50"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || retryAfterSeconds > 0}
              className="sk-touch-target sk-focus-ring px-4 py-1.5 sk-text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
            >
              {retryAfterSeconds > 0
                ? isAr
                  ? `انتظر ${retryAfterSeconds}ث`
                  : `Wait ${retryAfterSeconds}s`
                : isSubmitting
                ? isAr
                  ? "جارٍ الإنشاء..."
                  : "Creating..."
                : isAr
                ? "إنشاء"
                : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
