/** Import Step 3: Match key selection, normalization flags, and match/unmatched policies. */
import React from "react";
import { useTranslate } from "@refinedev/core";
import type {
  SkImportColumnMapping,
  SkImportMatchPolicy,
  SkImportOnMatchPolicy,
  SkImportOnUnmatchedPolicy,
  SkImportUpdateScope,
  SkImportWritableField,
} from "../types";

export interface StepMatchProps {
  writableFields: SkImportWritableField[];
  mapping: SkImportColumnMapping;
  policy: SkImportMatchPolicy;
  canCreate: boolean;
  canUpdate: boolean;
  onChangePolicy: (updater: SkImportMatchPolicy | ((prev: SkImportMatchPolicy) => SkImportMatchPolicy)) => void;
  isAr?: boolean;
}

export const StepMatch: React.FC<StepMatchProps> = ({
  writableFields,
  mapping,
  policy,
  canCreate,
  canUpdate,
  onChangePolicy,
  isAr = true,
}) => {
  const t = useTranslate();
  const mappedFields = writableFields.filter((f) => Boolean(mapping[f.key]));

  const toggleMatchKey = (key: string) => {
    onChangePolicy((prev) => {
      const exists = prev.matchKeys.includes(key);
      const nextKeys = exists
        ? prev.matchKeys.filter((k) => k !== key)
        : [...prev.matchKeys, key];
      return { ...prev, matchKeys: nextKeys };
    });
  };

  return (
    <div className="space-y-4 sk-text-xs">
      <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-2">
        <div className="font-semibold text-slate-800">
          {t("sk.import.matchKeyLabel", undefined, isAr ? "عمود المطابقة" : "Match Column")}
        </div>
        <div className="flex flex-wrap gap-2">
          {mappedFields.map((field) => {
            const active = policy.matchKeys.includes(field.key);
            return (
              <label
                key={field.key}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border cursor-pointer ${
                  active
                    ? "border-sky-500 bg-sky-50 text-sky-900 font-medium"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleMatchKey(field.key)}
                />
                <span>{isAr ? field.label : field.labelEn ?? field.label}</span>
              </label>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-3 sk-text-xs text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.normalizer.ignoreCase}
              onChange={(e) =>
                onChangePolicy((prev) => ({
                  ...prev,
                  normalizer: { ...prev.normalizer, ignoreCase: e.target.checked },
                }))
              }
            />
            <span>{t("sk.import.ignoreCase", undefined, isAr ? "تجاهل حالة الأحرف" : "Ignore Case")}</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.normalizer.trimWhitespace}
              onChange={(e) =>
                onChangePolicy((prev) => ({
                  ...prev,
                  normalizer: { ...prev.normalizer, trimWhitespace: e.target.checked },
                }))
              }
            />
            <span>{t("sk.import.trimWhitespace", undefined, isAr ? "قص المسافات الزائدة" : "Trim Whitespace")}</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.normalizer.normalizeArabicDigits}
              onChange={(e) =>
                onChangePolicy((prev) => ({
                  ...prev,
                  normalizer: { ...prev.normalizer, normalizeArabicDigits: e.target.checked },
                }))
              }
            />
            <span>
              {t(
                "sk.import.normalizeDigits",
                undefined,
                isAr ? "توحيد الأرقام العربية/الهندية (٠-٩ ← 0-9)" : "Normalize Arabic/Hindi Digits"
              )}
            </span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-2">
          <label className="block font-semibold text-slate-800">
            {t("sk.import.onMatchLabel", undefined, isAr ? "عند وجود تطابق" : "When Matched")}
          </label>
          <select
            value={policy.onMatch}
            onChange={(e) =>
              onChangePolicy((prev) => ({
                ...prev,
                onMatch: e.target.value as SkImportOnMatchPolicy,
              }))
            }
            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md bg-white"
          >
            {canUpdate && (
              <option value="update">
                {t("sk.import.onMatch.update", undefined, isAr ? "تحديث السجل الموجود" : "Update existing record")}
              </option>
            )}
            <option value="skip">
              {t("sk.import.onMatch.skip", undefined, isAr ? "تجاهل الصف (تخطي)" : "Skip row")}
            </option>
            {canCreate && (
              <option value="create">
                {t("sk.import.onMatch.create", undefined, isAr ? "إنشاء سجل جديد" : "Create new record")}
              </option>
            )}
          </select>

          {policy.onMatch === "update" && canUpdate && (
            <div className="pt-1 space-y-1">
              <label className="block sk-text-xs font-medium text-slate-600">
                {t("sk.import.updateModeLabel", undefined, isAr ? "نطاق التحديث" : "Update Scope")}
              </label>
              <select
                value={policy.updateScope}
                onChange={(e) =>
                  onChangePolicy((prev) => ({
                    ...prev,
                    updateScope: e.target.value as SkImportUpdateScope,
                  }))
                }
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md bg-white"
              >
                <option value="nonEmpty">
                  {t("sk.import.updateMode.nonEmpty", undefined, isAr ? "تحديث الحقول غير الفارغة فقط" : "Non-empty cells only")}
                </option>
                <option value="allMapped">
                  {t("sk.import.updateMode.allMapped", undefined, isAr ? "تحديث كل الأعمدة المربوطة" : "All mapped columns")}
                </option>
              </select>
            </div>
          )}
        </div>

        <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-2">
          <label className="block font-semibold text-slate-800">
            {t("sk.import.onUnmatchedLabel", undefined, isAr ? "عند عدم وجود تطابق" : "When Unmatched")}
          </label>
          <select
            value={policy.onUnmatched}
            onChange={(e) =>
              onChangePolicy((prev) => ({
                ...prev,
                onUnmatched: e.target.value as SkImportOnUnmatchedPolicy,
              }))
            }
            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md bg-white"
          >
            {canCreate && (
              <option value="create">
                {t("sk.import.onUnmatched.create", undefined, isAr ? "إنشاء سجل جديد" : "Create new record")}
              </option>
            )}
            <option value="skip">
              {t("sk.import.onUnmatched.skip", undefined, isAr ? "تجاهل الصف (تخطي)" : "Skip row")}
            </option>
          </select>
        </div>
      </div>
    </div>
  );
};
