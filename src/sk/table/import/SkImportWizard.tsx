/** Import toolbar button and multi-step modal wizard container. */
import React, { useEffect } from "react";
import { useTranslate } from "@refinedev/core";
import { Upload, X } from "lucide-react";
import { StepMapping } from "./steps/StepMapping";
import { StepMatch } from "./steps/StepMatch";
import { StepPreview } from "./steps/StepPreview";
import { StepResult } from "./steps/StepResult";
import { StepUpload } from "./steps/StepUpload";
import type { SkImportActions, SkImportState, SkImportStep } from "./types";

export interface SkImportButtonProps {
  enabled?: boolean;
  onClick: () => void;
  isAr?: boolean;
}

export const SkImportButton: React.FC<SkImportButtonProps> = ({
  enabled = true,
  onClick,
  isAr = true,
}) => {
  const t = useTranslate();
  if (!enabled) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="sk-touch-target inline-flex items-center gap-1.5 px-2.5 py-1 sk-text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
    >
      <Upload className="w-3.5 h-3.5 text-sky-600" />
      <span>{t("sk.import.button", undefined, isAr ? "استيراد" : "Import")}</span>
    </button>
  );
};

export interface SkImportWizardProps {
  enabled?: boolean;
  state: SkImportState;
  actions: SkImportActions;
  isAr?: boolean;
}

const STEPS: SkImportStep[] = ["upload", "mapping", "match", "preview", "result"];

export const SkImportWizard: React.FC<SkImportWizardProps> = ({
  enabled = true,
  state,
  actions,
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

  const canAdvanceMapping =
    Boolean(state.parsed) &&
    (state.duplicateHeaders.length === 0 || state.confirmedDuplicateHeaders) &&
    Object.values(state.mapping).some(Boolean);

  const canAdvanceMatch = state.matchPolicy.matchKeys.length > 0;
  const executableOpsCount =
    (state.preview?.counts.new ?? 0) + (state.preview?.counts.update ?? 0);

  const handleNext = async () => {
    if (state.step === "upload" && state.parsed) {
      actions.setStep("mapping");
    } else if (state.step === "mapping" && canAdvanceMapping) {
      actions.setStep("match");
    } else if (state.step === "match" && canAdvanceMatch) {
      actions.setStep("preview");
      await actions.preparePreview();
    } else if (state.step === "preview" && executableOpsCount > 0) {
      await actions.executeImport();
    }
  };

  const handleBack = () => {
    const idx = STEPS.indexOf(state.step);
    if (idx > 0 && state.step !== "result") {
      actions.setStep(STEPS[idx - 1]);
    }
  };

  return (
    <div
      className="sk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={actions.close}
    >
      <div
        className="sk-modal-panel w-full max-w-2xl rounded-xl border border-slate-200 bg-white dark:bg-slate-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <h3 className="sk-text-sm font-bold text-slate-900 dark:text-slate-100">
            {t("sk.import.title", undefined, isAr ? "استيراد بيانات من ملف جدول" : "Import Data from Spreadsheet")}
          </h3>
          <button
            type="button"
            onClick={actions.close}
            aria-label={t("sk.import.close", undefined, isAr ? "إغلاق" : "Close")}
            className="sk-touch-target sk-focus-ring p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="shrink-0 flex flex-wrap gap-1 px-4 py-2 border-b border-slate-100 bg-slate-50/40 sk-text-xs">
          {STEPS.map((stepKey) => {
            const active = state.step === stepKey;
            return (
              <span
                key={stepKey}
                className={`px-2 py-0.5 rounded font-medium ${
                  active ? "bg-slate-900 text-white" : "text-slate-500"
                }`}
              >
                {t(`sk.import.step.${stepKey}`, undefined, stepKey)}
              </span>
            );
          })}
        </div>

        <div className="sk-modal-body p-4 overflow-y-auto flex-1">
          {state.step === "upload" && (
            <StepUpload
              parsed={state.parsed}
              isParsing={state.isParsing}
              parseError={state.parseError}
              onUploadFile={(f) => void actions.uploadFile(f)}
              onSelectSheet={(s) => void actions.selectSheet(s)}
              onHeaderRowChange={(r) => void actions.setHeaderRowIndex(r)}
              isAr={isAr}
            />
          )}

          {state.step === "mapping" && state.parsed && (
            <StepMapping
              parsed={state.parsed}
              writableFields={state.writableFields}
              mapping={state.mapping}
              duplicateHeaders={state.duplicateHeaders}
              confirmedDuplicateHeaders={state.confirmedDuplicateHeaders}
              unmappedRequiredFields={state.unmappedRequiredFields}
              onChangeMapping={actions.setFieldMapping}
              onAutoMap={actions.runAutoMap}
              onClearMap={actions.clearMapping}
              onConfirmDuplicates={actions.setConfirmedDuplicateHeaders}
              isAr={isAr}
            />
          )}

          {state.step === "match" && (
            <StepMatch
              writableFields={state.writableFields}
              mapping={state.mapping}
              policy={state.matchPolicy}
              canCreate={state.canCreate}
              canUpdate={state.canUpdate}
              onChangePolicy={actions.setMatchPolicy}
              isAr={isAr}
            />
          )}

          {state.step === "preview" && (
            <StepPreview
              preview={state.preview}
              isPreparing={state.isPreparingPreview}
              previewError={state.previewError}
              onDownloadRejected={actions.downloadRejectedCsv}
              isAr={isAr}
            />
          )}

          {state.step === "result" && (
            <StepResult
              execution={state.execution}
              isExecuting={state.isExecuting}
              onCancel={actions.cancelImport}
              onRetryFailed={() => void actions.retryFailedRows()}
              isAr={isAr}
            />
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
          <div>
            {state.step !== "upload" && state.step !== "result" && (
              <button
                type="button"
                onClick={handleBack}
                className="px-3 py-1.5 sk-text-xs font-medium text-slate-600 border border-slate-200 rounded-md bg-white hover:bg-slate-50"
              >
                {t("sk.import.back", undefined, isAr ? "السابق" : "Back")}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={actions.close}
              className="px-3 py-1.5 sk-text-xs font-medium text-slate-600 border border-slate-200 rounded-md bg-white hover:bg-slate-50"
            >
              {state.step === "result" && !state.isExecuting
                ? t("sk.import.done", undefined, isAr ? "تم" : "Done")
                : t("sk.import.close", undefined, isAr ? "إغلاق" : "Close")}
            </button>

            {state.step !== "result" && (
              <button
                type="button"
                disabled={
                  (state.step === "upload" && (!state.parsed || state.isParsing)) ||
                  (state.step === "mapping" && !canAdvanceMapping) ||
                  (state.step === "match" && !canAdvanceMatch) ||
                  (state.step === "preview" &&
                    (state.isPreparingPreview || executableOpsCount === 0))
                }
                onClick={() => void handleNext()}
                className="px-3 py-1.5 sk-text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
              >
                {state.step === "preview"
                  ? t("sk.import.execute", undefined, isAr ? "بدء التنفيذ" : "Start Import")
                  : t("sk.import.next", undefined, isAr ? "التالي" : "Next")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
