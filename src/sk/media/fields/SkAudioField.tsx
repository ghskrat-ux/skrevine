/** Audio recording field with pause/resume, timer, MIME negotiation, preview, and file fallback. */
import React, { useCallback, useRef } from "react";
import { useTranslate } from "@refinedev/core";
import { Check, Mic, Pause, Play, RotateCcw, Square, Upload } from "lucide-react";
import { skUseMediaRecorder } from "../hooks/skUseMediaRecorder";
import { skUseUpload } from "../hooks/skUseUpload";
import {
  skFormatDuration,
  skIsMediaValue,
  type SkMediaFieldProps,
  type SkMediaValue,
} from "../types";
import { skResolveEffectiveMaxSizeMB, skValidateFile } from "../utils/validateFile";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { SkMediaPreview, SkUploadProgressBar } from "../ui/SkMediaPreview";

export const SkAudioField: React.FC<SkMediaFieldProps> = ({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  isAr = true,
  options,
  error: externalError,
  onError,
}) => {
  const t = useTranslate();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const maxDurationSec = options?.maxDurationSec ?? 600;
  const maxSizeMB = skResolveEffectiveMaxSizeMB(options?.maxSizeMB, options?.storage?.maxSizeMB, 15);

  const recorder = skUseMediaRecorder({
    kind: "audio",
    maxDurationSec,
    isAr,
  });

  const uploader = skUseUpload({
    uploadUrl: options?.uploadUrl,
    storage: options?.storage,
    maxSizeMB,
    getHeaders: options?.getHeaders,
    onUpload: options?.onUpload,
    isAr,
  });

  const currentMedia: SkMediaValue | null = skIsMediaValue(value) ? value : null;

  const saveRecording = useCallback(async () => {
    const file = recorder.state.file;
    if (!file) return;
    const uploaded = await uploader.actions.upload(file, {
      name: file.name,
      mime: recorder.state.mimeType || file.type || "audio/mp4",
      size: file.size,
      duration: recorder.state.elapsedSec,
    });
    if (uploaded) {
      onChange(uploaded);
      recorder.actions.reset();
    }
  }, [onChange, recorder.actions, recorder.state.elapsedSec, recorder.state.file, recorder.state.mimeType, uploader.actions]);

  const handleFallbackFile = useCallback(
    async (file: File | undefined) => {
      if (!file || disabled || readOnly) return;
      const check = skValidateFile(file, {
        accept: options?.accept ?? "audio/*",
        allowedExtensions: options?.allowedExtensions,
        maxSizeMB,
        isAr,
      });
      if (!check.valid) {
        onError?.(check.error);
        return;
      }
      const uploaded = await uploader.actions.upload(file, {
        name: file.name,
        mime: file.type || "audio/mp4",
        size: file.size,
      });
      if (uploaded) onChange(uploaded);
    },
    [disabled, isAr, maxSizeMB, onChange, onError, options?.accept, options?.allowedExtensions, readOnly, uploader.actions]
  );

  const handleRemove = useCallback(() => {
    if (currentMedia?.url?.startsWith("blob:") && typeof URL !== "undefined" && URL.revokeObjectURL) {
      URL.revokeObjectURL(currentMedia.url);
    }
    onChange(null);
  }, [currentMedia?.url, onChange]);

  const activeError = recorder.state.error ?? uploader.state.error ?? externalError ?? null;

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          {recorder.state.status === "idle" || recorder.state.status === "error" ? (
            <>
              <button
                type="button"
                disabled={disabled || uploader.state.isUploading}
                onClick={() => void recorder.actions.start()}
                aria-label={t("sk.media.recordAudio", undefined, isAr ? "تسجيل صوت" : "Record audio")}
                className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-100 sk-text-xs font-medium hover:bg-rose-100 disabled:opacity-50"
              >
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t("sk.media.recordAudio", undefined, isAr ? "تسجيل صوت" : "Record audio")}</span>
              </button>

              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  void handleFallbackFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={disabled || uploader.state.isUploading}
                onClick={() => fileRef.current?.click()}
                aria-label={t("sk.media.chooseAudioFile", undefined, isAr ? "اختيار ملف صوتي" : "Choose audio file")}
                className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 sk-text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t("sk.media.chooseFile", undefined, isAr ? "اختيار ملف" : "Choose file")}</span>
              </button>
            </>
          ) : recorder.state.status === "recording" || recorder.state.status === "paused" ? (
            <div className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 w-full">
              <span className="inline-flex items-center gap-1.5 sk-text-xs font-mono font-semibold text-rose-700 dark:text-rose-200 tabular-nums px-1">
                <span className={`w-2.5 h-2.5 rounded-full ${recorder.state.status === "recording" ? "bg-rose-600 animate-pulse" : "bg-amber-500"}`} />
                {skFormatDuration(recorder.state.elapsedSec)} / {skFormatDuration(maxDurationSec)}
              </span>

              {recorder.state.status === "recording" ? (
                <button
                  type="button"
                  onClick={recorder.actions.pause}
                  aria-label={t("sk.media.pause", undefined, isAr ? "إيقاف مؤقت" : "Pause")}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-slate-800 sk-text-xs font-medium"
                >
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>{t("sk.media.pause", undefined, isAr ? "مؤقت" : "Pause")}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={recorder.actions.resume}
                  aria-label={t("sk.media.resume", undefined, isAr ? "استئناف" : "Resume")}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-sky-300 bg-sky-50 text-sky-900 sk-text-xs font-medium"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{t("sk.media.resume", undefined, isAr ? "استئناف" : "Resume")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={recorder.actions.stop}
                aria-label={t("sk.media.stop", undefined, isAr ? "إيقاف" : "Stop")}
                className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg bg-slate-900 text-white sk-text-xs font-medium"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                <span>{t("sk.media.stop", undefined, isAr ? "إيقاف" : "Stop")}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 w-full">
              {recorder.state.previewUrl && (
                <audio src={recorder.state.previewUrl} controls className="w-full h-10" />
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploader.state.isUploading}
                  onClick={() => void saveRecording()}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold hover:bg-sky-700 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{t("sk.media.saveRecording", undefined, isAr ? "اعتماد التسجيل" : "Save recording")}</span>
                </button>
                <button
                  type="button"
                  onClick={recorder.actions.reset}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-slate-700 sk-text-xs font-medium"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>{t("sk.media.retake", undefined, isAr ? "إعادة التسجيل" : "Retake")}</span>
                </button>
              </div>
            </div>
          )}
          <p className="w-full sk-text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {isAr ? `الحد الأقصى ${maxSizeMB} ميجابايت` : `Max ${maxSizeMB} MB`}
          </p>
        </div>
      )}

      {uploader.state.isUploading && (
        <SkUploadProgressBar progress={uploader.state.progress} onCancel={uploader.actions.cancel} isAr={isAr} />
      )}

      <SkMediaErrorBanner
        error={activeError}
        isAr={isAr}
        onRetry={uploader.state.canRetry ? () => void uploader.actions.retry() : undefined}
        onDismiss={() => {
          recorder.actions.reset();
          uploader.actions.clearError();
        }}
      />

      {currentMedia && (
        <SkMediaPreview
          value={currentMedia}
          kind="audio"
          readOnly={readOnly || disabled}
          isAr={isAr}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
};
