/** Image field with separate Capture (camera) and Gallery buttons, EXIF compression, and preview. */
import React, { useCallback, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Camera, ImagePlus } from "lucide-react";
import { skUseUpload } from "../hooks/skUseUpload";
import {
  skIsMediaValue,
  type SkMediaError,
  type SkMediaFieldProps,
  type SkMediaValue,
} from "../types";
import { skCompressImage } from "../utils/compressImage";
import { skResolveEffectiveMaxSizeMB, skValidateFile } from "../utils/validateFile";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { SkMediaPreview, SkUploadProgressBar } from "../ui/SkMediaPreview";

export const SkImageField: React.FC<SkMediaFieldProps> = ({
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
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [localError, setLocalError] = useState<SkMediaError | null>(null);

  const facing = options?.facing ?? "environment";
  const maxSizeMB = skResolveEffectiveMaxSizeMB(options?.maxSizeMB, options?.storage?.maxSizeMB, 1);
  const maxWidthOrHeight = options?.maxWidthOrHeight ?? 1920;

  const uploader = skUseUpload({
    uploadUrl: options?.uploadUrl,
    storage: options?.storage,
    maxSizeMB,
    getHeaders: options?.getHeaders,
    onUpload: options?.onUpload,
    isAr,
  });

  const currentMedia: SkMediaValue | null = skIsMediaValue(value)
    ? value
    : typeof value === "string" && value
    ? { url: value, name: value.split("/").pop() || "image", mime: "image/*", size: 0 }
    : null;

  const setErr = useCallback(
    (err: SkMediaError | null) => {
      setLocalError(err);
      onError?.(err);
    },
    [onError]
  );

  const processFile = useCallback(
    async (file: File | undefined) => {
      if (!file || disabled || readOnly) return;
      setErr(null);

      const check = skValidateFile(file, {
        accept: options?.accept ?? "image/*,.heic,.heif",
        allowedExtensions: options?.allowedExtensions,
        maxSizeMB: Math.max(maxSizeMB, 25),
        isAr,
      });
      if (!check.valid) {
        setErr(check.error);
        return;
      }

      try {
        setIsCompressing(true);
        const compressed = await skCompressImage(file, {
          maxSizeMB,
          maxWidthOrHeight,
          useWebWorker: true,
        });
        setIsCompressing(false);

        const uploaded = await uploader.actions.upload(compressed.file, {
          name: compressed.file.name,
          mime: compressed.file.type || "image/jpeg",
          size: compressed.file.size,
          width: compressed.width,
          height: compressed.height,
        });
        if (uploaded) {
          if (currentMedia?.url?.startsWith("blob:") && typeof URL !== "undefined" && URL.revokeObjectURL) {
            URL.revokeObjectURL(currentMedia.url);
          }
          onChange(uploaded);
        }
      } catch (err) {
        setIsCompressing(false);
        setErr({
          code: "COMPRESSION_FAILED",
          message: isAr ? "تعذّر معالجة أو ضغط الصورة المختارة." : "Failed to process selected image.",
          recoverable: true,
          cause: err,
        });
      }
    },
    [
      currentMedia?.url,
      disabled,
      isAr,
      maxSizeMB,
      maxWidthOrHeight,
      onChange,
      options?.accept,
      options?.allowedExtensions,
      readOnly,
      setErr,
      uploader.actions,
    ]
  );

  const handleRemove = useCallback(() => {
    if (currentMedia?.url?.startsWith("blob:") && typeof URL !== "undefined" && URL.revokeObjectURL) {
      URL.revokeObjectURL(currentMedia.url);
    }
    onChange(null);
  }, [currentMedia?.url, onChange]);

  const activeError = localError ?? uploader.state.error ?? externalError ?? null;
  const busy = isCompressing || uploader.state.isUploading;

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture={facing}
            className="hidden"
            onChange={(e) => {
              void processFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept={typeof options?.accept === "string" ? options.accept : "image/*,.heic,.heif"}
            className="hidden"
            onChange={(e) => {
              void processFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => cameraInputRef.current?.click()}
            aria-label={t("sk.media.capturePhoto", undefined, isAr ? "التقاط" : "Capture")}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-100 sk-text-xs font-medium hover:bg-sky-100 disabled:opacity-50"
          >
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t("sk.media.capturePhoto", undefined, isAr ? "التقاط" : "Capture")}</span>
          </button>

          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => galleryInputRef.current?.click()}
            aria-label={t("sk.media.fromGallery", undefined, isAr ? "من المعرض" : "From Gallery")}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 sk-text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t("sk.media.fromGallery", undefined, isAr ? "من المعرض" : "From Gallery")}</span>
          </button>
          <p className="w-full sk-text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {isAr ? `الحد الأقصى ${maxSizeMB} ميجابايت` : `Max ${maxSizeMB} MB`}
          </p>
        </div>
      )}

      {isCompressing && (
        <p className="sk-text-xs text-slate-600 dark:text-slate-300" role="status">
          {t("sk.media.compressing", undefined, isAr ? "جارٍ تحسين حجم الصورة..." : "Optimizing image...")}
        </p>
      )}

      {uploader.state.isUploading && (
        <SkUploadProgressBar
          progress={uploader.state.progress}
          onCancel={uploader.actions.cancel}
          isAr={isAr}
        />
      )}

      <SkMediaErrorBanner
        error={activeError}
        isAr={isAr}
        onRetry={uploader.state.canRetry ? () => void uploader.actions.retry() : undefined}
        onDismiss={() => {
          setErr(null);
          uploader.actions.clearError();
        }}
      />

      {currentMedia && (
        <SkMediaPreview
          value={currentMedia}
          kind="image"
          readOnly={readOnly || disabled}
          isAr={isAr}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
};
