/** Video recording field using fullscreen SkCameraSheet, capture fallback, and MIME negotiation. */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Check, Pause, Play, RotateCcw, Square, Upload, Video } from "lucide-react";
import { skUseMediaRecorder } from "../hooks/skUseMediaRecorder";
import { skUseUpload } from "../hooks/skUseUpload";
import {
  skFormatDuration,
  skIsMediaValue,
  type SkMediaFieldProps,
  type SkMediaValue,
} from "../types";
import { skResolveEffectiveMaxSizeMB, skValidateFile } from "../utils/validateFile";
import { SkCameraSheet } from "../ui/SkCameraSheet";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { SkMediaPreview, SkUploadProgressBar } from "../ui/SkMediaPreview";

export const SkVideoField: React.FC<SkMediaFieldProps> = ({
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const maxDurationSec = options?.maxDurationSec ?? 300;
  const maxSizeMB = skResolveEffectiveMaxSizeMB(options?.maxSizeMB, options?.storage?.maxSizeMB, 50);
  const facing = options?.facing ?? "environment";

  const recorder = skUseMediaRecorder({
    kind: "video",
    maxDurationSec,
    videoBitsPerSecond: options?.videoBitsPerSecond ?? 2_500_000,
    facing,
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

  useEffect(() => {
    const el = liveVideoRef.current;
    if (!el) return;
    if (recorder.state.liveStream) {
      el.srcObject = recorder.state.liveStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [recorder.state.liveStream]);

  const currentMedia: SkMediaValue | null = skIsMediaValue(value) ? value : null;

  const openRecorder = useCallback(() => {
    setSheetOpen(true);
    void recorder.actions.start();
  }, [recorder.actions]);

  const closeRecorder = useCallback(() => {
    setSheetOpen(false);
    recorder.actions.reset();
  }, [recorder.actions]);

  const saveRecording = useCallback(async () => {
    const file = recorder.state.file;
    if (!file) return;
    const uploaded = await uploader.actions.upload(file, {
      name: file.name,
      mime: recorder.state.mimeType || file.type || "video/mp4",
      size: file.size,
      duration: recorder.state.elapsedSec,
    });
    if (uploaded) {
      onChange(uploaded);
      setSheetOpen(false);
      recorder.actions.reset();
    }
  }, [onChange, recorder.actions, recorder.state.elapsedSec, recorder.state.file, recorder.state.mimeType, uploader.actions]);

  const handleFallbackFile = useCallback(
    async (file: File | undefined) => {
      if (!file || disabled || readOnly) return;
      const check = skValidateFile(file, {
        accept: options?.accept ?? "video/*",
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
        mime: file.type || "video/mp4",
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

  const activeError = (!sheetOpen ? recorder.state.error : null) ?? uploader.state.error ?? externalError ?? null;

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={disabled || uploader.state.isUploading}
            onClick={openRecorder}
            aria-label={t("sk.media.recordVideo", undefined, isAr ? "تسجيل فيديو" : "Record video")}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-100 sk-text-xs font-medium hover:bg-sky-100 disabled:opacity-50"
          >
            <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t("sk.media.recordVideo", undefined, isAr ? "تسجيل فيديو" : "Record video")}</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            capture={facing}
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
            aria-label={t("sk.media.chooseVideoFile", undefined, isAr ? "اختيار فيديو" : "Choose video")}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 sk-text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t("sk.media.chooseFile", undefined, isAr ? "اختيار ملف" : "Choose file")}</span>
          </button>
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
          kind="video"
          readOnly={readOnly || disabled}
          isAr={isAr}
          onRemove={handleRemove}
        />
      )}

      <SkCameraSheet
        isOpen={sheetOpen}
        title={t("sk.media.videoRecorderTitle", undefined, isAr ? "تسجيل فيديو" : "Record Video")}
        onClose={closeRecorder}
        isAr={isAr}
        footer={
          recorder.state.status === "recording" || recorder.state.status === "paused" ? (
            <>
              <span className="font-mono sk-text-sm text-rose-300 tabular-nums px-2">
                {skFormatDuration(recorder.state.elapsedSec)} / {skFormatDuration(maxDurationSec)}
              </span>
              {recorder.state.status === "recording" ? (
                <button
                  type="button"
                  onClick={recorder.actions.pause}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg border border-slate-600 bg-slate-800 text-white sk-text-xs font-medium"
                >
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>{t("sk.media.pause", undefined, isAr ? "مؤقت" : "Pause")}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={recorder.actions.resume}
                  className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg border border-sky-500 bg-sky-700 text-white sk-text-xs font-medium"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{t("sk.media.resume", undefined, isAr ? "استئناف" : "Resume")}</span>
                </button>
              )}
              <button
                type="button"
                onClick={recorder.actions.stop}
                className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-rose-600 text-white sk-text-xs font-semibold"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                <span>{t("sk.media.stop", undefined, isAr ? "إيقاف" : "Stop")}</span>
              </button>
            </>
          ) : recorder.state.status === "recorded" ? (
            <>
              <button
                type="button"
                onClick={() => void saveRecording()}
                disabled={uploader.state.isUploading}
                className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold disabled:opacity-50"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{t("sk.media.saveRecording", undefined, isAr ? "اعتماد التسجيل" : "Save recording")}</span>
              </button>
              <button
                type="button"
                onClick={() => void recorder.actions.start()}
                className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg border border-slate-600 bg-slate-800 text-white sk-text-xs font-medium"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>{t("sk.media.retake", undefined, isAr ? "إعادة التسجيل" : "Retake")}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-slate-600 bg-slate-800 text-white sk-text-xs font-medium"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{t("sk.media.chooseFile", undefined, isAr ? "اختيار ملف" : "Choose file")}</span>
            </button>
          )
        }
      >
        <div className="w-full max-w-2xl space-y-3">
          {recorder.state.status === "recorded" && recorder.state.previewUrl ? (
            <video src={recorder.state.previewUrl} controls className="w-full max-h-[65dvh] rounded-xl bg-black" />
          ) : (
            <video ref={liveVideoRef} playsInline muted className="w-full max-h-[65dvh] rounded-xl bg-black object-cover" />
          )}
          {recorder.state.error && (
            <SkMediaErrorBanner error={recorder.state.error} isAr={isAr} />
          )}
        </div>
      </SkCameraSheet>
    </div>
  );
};
