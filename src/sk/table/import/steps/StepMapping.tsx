/** Import Step 2: Maps spreadsheet columns to writable fields with 3 sample values and duplicate/required guards. */
import React from "react";
import { useTranslate } from "@refinedev/core";
import { AlertTriangle, Sparkles } from "lucide-react";
import type { SkImportColumnMapping, SkImportWritableField, SkSpreadsheetParseResult } from "../types";

export interface StepMappingProps {
  parsed: SkSpreadsheetParseResult;
  writableFields: SkImportWritableField[];
  mapping: SkImportColumnMapping;
  duplicateHeaders: string[];
  confirmedDuplicateHeaders: boolean;
  unmappedRequiredFields: SkImportWritableField[];
  onChangeMapping: (fieldKey: string, sourceHeader: string) => void;
  onAutoMap: () => void;
  onClearMap: () => void;
  onConfirmDuplicates: (confirmed: boolean) => void;
  isAr?: boolean;
}

export const StepMapping: React.FC<StepMappingProps> = ({
  parsed,
  writableFields,
  mapping,
  duplicateHeaders,
  confirmedDuplicateHeaders,
  unmappedRequiredFields,
  onChangeMapping,
  onAutoMap,
  onClearMap,
  onConfirmDuplicates,
  isAr = true,
}) => {
  const t = useTranslate();
  const duplicateSet = new Set(duplicateHeaders);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="sk-text-xs text-slate-600">
          {isAr
            ? "يتم عرض الحقول القابلة للكتابة فقط (الحقول الحساسة وللقراءة فقط مخفية)."
            : "Showing writable non-sensitive fields only."}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAutoMap}
            className="inline-flex items-center gap-1 px-2.5 py-1 sk-text-xs font-medium rounded-md border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t("sk.import.autoMap", undefined, isAr ? "ربط تلقائي" : "Auto-Map")}</span>
          </button>
          <button
            type="button"
            onClick={onClearMap}
            className="px-2.5 py-1 sk-text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            {t("sk.import.clearMap", undefined, isAr ? "مسح الربط" : "Clear")}
          </button>
        </div>
      </div>

      {duplicateHeaders.length > 0 && (
        <div className="px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 sk-text-xs text-amber-900 space-y-1.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              {t(
                "sk.import.duplicateWarning",
                undefined,
                isAr
                  ? "هذا العمود مربوط لأكثر من حقل بالجدول. يرجى تأكيد السماح بالتكرار أو تغييره."
                  : "A source column is mapped to multiple target fields."
              )}{" "}
              ({duplicateHeaders.join("، ")})
            </span>
          </div>
          <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedDuplicateHeaders}
              onChange={(e) => onConfirmDuplicates(e.target.checked)}
            />
            <span>{t("sk.import.allowDuplicate", undefined, isAr ? "السماح بالربط المكرر" : "Allow duplicate mapping")}</span>
          </label>
        </div>
      )}

      {unmappedRequiredFields.length > 0 && (
        <div className="px-3 py-2 rounded-lg border border-amber-200 bg-amber-50/70 sk-text-xs text-amber-900">
          <span className="font-semibold">
            {t("sk.import.requiredWarning", undefined, isAr ? "حقول إجبارية غير مربوطة" : "Unmapped required fields")}:
          </span>{" "}
          {unmappedRequiredFields.map((f) => (isAr ? f.label : f.labelEn ?? f.label)).join("، ")}
        </div>
      )}

      <div className="space-y-2">
        {writableFields.map((field) => {
          const selectedHeader = mapping[field.key] ?? "";
          const isDup = selectedHeader !== "" && duplicateSet.has(selectedHeader);
          const samples = selectedHeader ? parsed.sampleRowsByColumn[selectedHeader] ?? [] : [];

          return (
            <div
              key={field.key}
              className={`p-2.5 rounded-lg border ${
                isDup ? "border-amber-300 bg-amber-50/40" : "border-slate-200 bg-white"
              } space-y-1.5`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="sk-text-xs font-semibold text-slate-800">
                  {isAr ? field.label : field.labelEn ?? field.label}
                  {field.required && <span className="text-rose-600 ms-1">*</span>}
                  <span className="ms-1.5 sk-text-xs font-mono text-slate-400">({field.type})</span>
                </div>

                <select
                  value={selectedHeader}
                  onChange={(e) => onChangeMapping(field.key, e.target.value)}
                  className="sm:w-64 px-2.5 py-1.5 sk-text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="">
                    {t("sk.import.unmapped", undefined, isAr ? "-- تجاهل / غير مربوط --" : "-- Ignore / Unmapped --")}
                  </option>
                  {parsed.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>

              {selectedHeader && (
                <div className="sk-text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-slate-600">
                    {t("sk.import.samplesLabel", undefined, isAr ? "أول 3 قيم" : "Sample values")}:
                  </span>
                  {samples.length > 0 ? (
                    samples.map((s, idx) => (
                      <span
                        key={`${field.key}-s-${idx}`}
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono truncate max-w-[180px]"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="italic">{isAr ? "(فارغ)" : "(empty)"}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
