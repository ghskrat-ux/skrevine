/** Permission-aware bulk edit modal with per-field enable toggle, explicit clear, and retry UI. */
import React, { useEffect } from "react";
import { useTranslate } from "@refinedev/core";
import { RotateCcw, X } from "lucide-react";
import { skBuildBulkPatch } from "./skBuildBulkPatch";
import type { SkBulkEditActions, SkBulkEditState } from "./types";
import type { SkResourceDefinition } from "../core/types";

export interface SkBulkEditModalProps {
  enabled?: boolean;
  state: SkBulkEditState;
  actions: SkBulkEditActions;
  resourceDefinition?: SkResourceDefinition | null;
  isAr?: boolean;
}

export const SkBulkEditModal: React.FC<SkBulkEditModalProps> = ({
  enabled = true,
  state,
  actions,
  resourceDefinition,
  isAr = true,
}) => {
  const t = useTranslate();
  useEffect(() => {
    if (!enabled || !state.isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") actions.close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [actions, enabled, state.isOpen]);

  if (!enabled || !state.isOpen) return null;

  const patch = skBuildBulkPatch({
    fieldDrafts: state.fieldDrafts,
    writableFields: state.writableFields,
    resourceDefinition,
  });
  const patchKeys = Object.keys(patch);
  const fieldLabels = state.writableFields
    .filter((f) => patchKeys.includes(f.key))
    .map((f) => (isAr ? f.label : f.labelEn ?? f.label))
    .join("، ");

  const canSubmit =
    patchKeys.length > 0 &&
    state.selectedCount > 0 &&
    !state.isSubmitting &&
    state.retryAfterSeconds === 0;

  return (
    <div
      className="sk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={actions.close}
    >
      <div
        className="sk-modal-panel w-full max-w-lg rounded-xl border border-slate-200 bg-white dark:bg-slate-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <h3 className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
            {t("sk.bulkEdit.title", undefined, isAr ? "تعديل جماعي للسجلات المحددة" : "Bulk Edit Selected Records")}
          </h3>
          <button
            type="button"
            onClick={actions.close}
            aria-label={t("sk.bulkEdit.close", undefined, isAr ? "إغلاق" : "Close")}
            className="sk-touch-target sk-focus-ring p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) void actions.applyBulkEdit();
          }}
          className="sk-modal-body p-4 space-y-3 overflow-y-auto flex-1 sk-text-xs"
        >
          {state.writableFields.map((field) => {
            const draft = state.fieldDrafts[field.key] ?? {
              enabled: false,
              clear: false,
              value: "",
            };
            const fieldTitle = isAr ? field.label : field.labelEn ?? field.label;

            return (
              <div
                key={field.key}
                className={`p-2.5 rounded-lg border space-y-2 ${
                  draft.enabled ? "border-sky-300 bg-sky-50/30" : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={(e) => actions.toggleField(field.key, e.target.checked)}
                    />
                    <span>{fieldTitle}</span>
                    <span className="sk-text-xs font-normal text-slate-500">
                      ({t("sk.bulkEdit.editField", undefined, isAr ? "تعديل هذا الحقل" : "Edit this field")})
                    </span>
                  </label>

                  {draft.enabled && !field.required && (
                    <label className="inline-flex items-center gap-1.5 sk-text-xs text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.clear}
                        onChange={(e) => actions.setFieldClear(field.key, e.target.checked)}
                      />
                      <span>{t("sk.bulkEdit.clearValue", undefined, isAr ? "مسح القيمة" : "Clear value")}</span>
                    </label>
                  )}
                </div>

                {draft.enabled && !draft.clear && (
                  <div>
                    {field.options && field.options.length > 0 ? (
                      <select
                        value={String(draft.value ?? "")}
                        onChange={(e) => actions.setFieldValue(field.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md"
                      >
                        <option value="">{isAr ? "-- اختر قيمة --" : "-- Select --"}</option>
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isAr ? opt.label : opt.labelEn ?? opt.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "bool" || field.cellType === "boolean" ? (
                      <label className="inline-flex items-center gap-2 sk-text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.value)}
                          onChange={(e) => actions.setFieldValue(field.key, e.target.checked)}
                        />
                        <span>{isAr ? "مفعّل" : "Enabled"}</span>
                      </label>
                    ) : (
                      <input
                        type={
                          field.type === "int" || field.type === "decimal"
                            ? "number"
                            : field.type === "date"
                            ? "date"
                            : "text"
                        }
                        value={
                          draft.value === undefined || draft.value === null ? "" : String(draft.value)
                        }
                        onChange={(e) => actions.setFieldValue(field.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 sk-text-xs bg-white border border-slate-200 rounded-md"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {patchKeys.length > 0 ? (
            <div className="px-3 py-2 rounded-lg border border-sky-200 bg-sky-50 text-sky-900 font-medium">
              {t(
                "sk.bulkEdit.confirmSummary",
                { count: state.selectedCount, fields: fieldLabels },
                isAr
                  ? `سيتم تعديل ${state.selectedCount} سجلاً في الحقول: ${fieldLabels}`
                  : `${state.selectedCount} records will be updated in fields: ${fieldLabels}`
              )}
            </div>
          ) : (
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
              {t("sk.bulkEdit.noFieldsSelected", undefined, isAr ? "اختر حقلاً واحداً على الأقل لتعديله." : "Enable at least one field to update.")}
            </div>
          )}

          {state.result && (
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex flex-wrap items-center gap-3 font-semibold">
                <span className="text-emerald-700">
                  {t("sk.bulkEdit.applied", undefined, isAr ? "تم تحديث" : "Applied")}: {state.result.appliedCount}
                </span>
                <span className="text-slate-600">
                  {t("sk.bulkEdit.ignored", undefined, isAr ? "تم تجاهل" : "Ignored")}: {state.result.ignoredCount}
                </span>
                <span className="text-rose-700">
                  {t("sk.bulkEdit.rejected", undefined, isAr ? "مرفوض" : "Rejected")}: {state.result.rejected.length}
                </span>
              </div>

              {state.result.rejected.length > 0 && (
                <div className="space-y-1.5">
                  <div className="sk-text-xs text-rose-700 max-h-24 overflow-y-auto space-y-0.5">
                    {state.result.rejected.map((r, i) => (
                      <div key={`${r.id}-${i}`}>
                        #{r.id}: {r.message}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={state.isSubmitting}
                    onClick={() => void actions.retryFailed()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 text-white hover:bg-amber-700 font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {t("sk.bulkEdit.retryFailed", undefined, isAr ? "إعادة محاولة السجلات الفاشلة" : "Retry Failed Records")}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={actions.close}
              className="px-3 py-1.5 sk-text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50"
            >
              {t("sk.bulkEdit.cancel", undefined, isAr ? "إلغاء" : "Cancel")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-3 py-1.5 sk-text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
            >
              {state.retryAfterSeconds > 0
                ? isAr
                  ? `انتظر ${state.retryAfterSeconds}ث`
                  : `Wait ${state.retryAfterSeconds}s`
                : state.isSubmitting
                ? t("sk.bulkEdit.applying", undefined, isAr ? "جارٍ التحديث..." : "Updating...")
                : t("sk.bulkEdit.apply", undefined, isAr ? "تطبيق التعديل الجماعي" : "Apply Bulk Edit")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
