/** Image-to-text OCR field enforcing mandatory human review and VIN validation before saving. */
import React, { useCallback, useMemo, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { AlertTriangle, Camera, Check, Sparkles } from "lucide-react";
import { skSanitizeScannedValue } from "../targets/resolveTarget";
import type { SkMediaFieldProps } from "../types";
import { skRunOptionalTesseractOcr, type SkOcrExtractedCandidate, type SkOcrResult } from "./tesseractAdapter";
import { skValidateVin } from "./vinValidator";

export interface SkOcrReviewFieldProps extends SkMediaFieldProps {
  /** Optional handler delegating image extraction to the ai-assist workflow (extractFields / ocrPlateVin). */
  onAiAssistExtract?: (
    file: File,
    taskId: string
  ) => Promise<SkOcrResult | SkOcrExtractedCandidate[] | null>;
}

export const SkOcrReviewField: React.FC<SkOcrReviewFieldProps> = ({
  name,
  label,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  isAr = true,
  options,
  onAiAssistExtract,
}) => {
  const t = useTranslate();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<SkOcrExtractedCandidate[]>([]);

  const currentText = typeof value === "string" ? value : "";
  const isVin = Boolean(options?.ocr?.isVin);
  const taskId = options?.ocr?.taskId ?? (isVin ? "ocrPlateVin" : "extractFields");

  const vinCheck = useMemo(
    () => (isVin && currentText ? skValidateVin(currentText, { isAr }) : null),
    [currentText, isAr, isVin]
  );

  const handleFile = useCallback(
    async (file: File) => {
      setLoading(true);
      setWarning(null);
      setCandidates([]);
      try {
        if (options?.ocr?.useLocalTesseract) {
          const localRes = await skRunOptionalTesseractOcr(file, {
            lang: options.ocr.lang,
            isAr,
          });
          setWarning(localRes.warning ?? null);
          setCandidates(localRes.candidates);
          return;
        }

        if (onAiAssistExtract) {
          const res = await onAiAssistExtract(file, taskId);
          if (Array.isArray(res)) {
            setCandidates(res);
          } else if (res) {
            setWarning(res.warning ?? null);
            setCandidates(res.candidates);
          }
          return;
        }

        setWarning(
          isAr
            ? "لم يُربط مسار ai-assist بعد. فضّل قراءة الباركود/QR لـ VIN أو أدخل النص يدوياً."
            : "No ai-assist extraction route attached yet. Prefer barcode/QR for VIN or enter manually."
        );
      } finally {
        setLoading(false);
      }
    },
    [isAr, onAiAssistExtract, options?.ocr?.lang, options?.ocr?.useLocalTesseract, taskId]
  );

  const handleConfirmRow = useCallback(
    (rawVal: string) => {
      const clean = skSanitizeScannedValue(rawVal);
      onChange(isVin ? clean.toUpperCase() : clean);
      setCandidates([]);
    },
    [isVin, onChange]
  );

  const updateCandidate = useCallback((index: number, nextVal: string) => {
    setCandidates((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, value: nextVal } : item))
    );
  }, []);

  const fieldLabel = label ?? t("sk.ocr.label", undefined, isAr ? "قراءة نص من صورة (مراجعة إلزامية)" : "Image OCR (review required)");

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          name={name}
          value={currentText}
          readOnly={readOnly}
          disabled={disabled}
          onChange={(e) => onChange(isVin ? e.target.value.toUpperCase() : e.target.value)}
          aria-label={fieldLabel}
          placeholder={
            isVin
              ? isAr ? "أدخل VIN (17 خانة) أو التقط صورة" : "Enter 17-char VIN or capture"
              : fieldLabel
          }
          className="flex-1 min-w-[180px] min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 sk-text-sm"
        />

        {!readOnly && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={disabled || loading}
              onClick={() => fileRef.current?.click()}
              aria-label={t("sk.ocr.capture", undefined, isAr ? "التقاط صورة للاستخراج" : "Capture image for OCR")}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 sk-text-xs font-medium disabled:opacity-50"
            >
              {onAiAssistExtract && !options?.ocr?.useLocalTesseract ? (
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{loading ? (isAr ? "جارٍ القراءة..." : "Reading...") : (isAr ? "قراءة من صورة" : "Extract from image")}</span>
            </button>
          </>
        )}
      </div>

      {vinCheck && !vinCheck.valid && (
        <div role="alert" className="flex items-start gap-2 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 sk-text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            {vinCheck.errors.map((err, i) => (
              <div key={i}>{err}</div>
            ))}
          </div>
        </div>
      )}

      {warning && (
        <div role="status" className="px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 sk-text-xs">
          {warning}
        </div>
      )}

      {candidates.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-x-auto">
          <table className="w-full sk-text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="p-2 text-start font-semibold">{isAr ? "الحقل" : "Field"}</th>
                <th className="p-2 text-start font-semibold">{isAr ? "القيمة المقترحة (قابلة للتعديل)" : "Suggested value (editable)"}</th>
                <th className="p-2 text-end font-semibold">{isAr ? "تأكيد" : "Confirm"}</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((cand, idx) => (
                <tr key={`${cand.field}-${idx}`} className="border-t border-slate-200 dark:border-slate-700">
                  <td className="p-2 font-mono">{cand.field}</td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={cand.value}
                      onChange={(e) => updateCandidate(idx, e.target.value)}
                      className="w-full min-h-[44px] px-2 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                    />
                  </td>
                  <td className="p-2 text-end">
                    <button
                      type="button"
                      onClick={() => handleConfirmRow(cand.value)}
                      className="sk-touch-target sk-focus-ring inline-flex items-center gap-1 min-h-[44px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{isAr ? "اعتماد" : "Apply"}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
