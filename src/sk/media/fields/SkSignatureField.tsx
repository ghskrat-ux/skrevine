/** Lazy signature pad field powered by react-signature-canvas storing PNG metadata. */
import React, { Suspense, useCallback, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Check, Eraser, PenTool } from "lucide-react";
import { skUseUpload } from "../hooks/skUseUpload";
import {
  skIsMediaValue,
  type SkMediaError,
  type SkMediaFieldProps,
  type SkMediaValue,
} from "../types";
import { skResolveEffectiveMaxSizeMB } from "../utils/validateFile";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { SkMediaPreview, SkUploadProgressBar } from "../ui/SkMediaPreview";

interface SignatureCanvasHandle {
  isEmpty: () => boolean;
  clear: () => void;
  getCanvas: () => HTMLCanvasElement;
  toDataURL: (type?: string) => string;
}

const LazySignatureCanvas = React.lazy(async () => {
  const mod = await import("react-signature-canvas");
  const Comp = (mod.default ?? mod) as React.ComponentType<{
    ref?: React.Ref<SignatureCanvasHandle>;
    penColor?: string;
    backgroundColor?: string;
    canvasProps?: React.CanvasHTMLAttributes<HTMLCanvasElement>;
  }>;
  return { default: Comp };
});

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, base64] = dataUrl.split(",");
  const mime = meta?.match(/:(.*?);/)?.[1] ?? "image/png";
  const binary = atob(base64 ?? "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export const SkSignatureField: React.FC<SkMediaFieldProps> = ({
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
  const padRef = useRef<SignatureCanvasHandle | null>(null);
  const [isDrawingOpen, setIsDrawingOpen] = useState(false);
  const [localError, setLocalError] = useState<SkMediaError | null>(null);

  const maxSizeMB = skResolveEffectiveMaxSizeMB(options?.maxSizeMB, options?.storage?.maxSizeMB, 2);

  const uploader = skUseUpload({
    uploadUrl: options?.uploadUrl,
    storage: options?.storage,
    maxSizeMB,
    getHeaders: options?.getHeaders,
    onUpload: options?.onUpload,
    isAr,
  });

  const currentMedia: SkMediaValue | null = skIsMediaValue(value) ? value : null;

  const handleSave = useCallback(async () => {
    const pad = padRef.current;
    if (!pad || pad.isEmpty()) {
      const err: SkMediaError = {
        code: "UNKNOWN",
        message: isAr ? "يرجى التوقيع داخل المربع أولاً." : "Please draw a signature first.",
        recoverable: true,
      };
      setLocalError(err);
      onError?.(err);
      return;
    }

    setLocalError(null);
    const canvas = pad.getCanvas();
    const dataUrl = pad.toDataURL("image/png");
    const blob = dataUrlToBlob(dataUrl);
    const file = new File([blob], `signature-${Date.now()}.png`, { type: "image/png" });

    const uploaded = await uploader.actions.upload(file, {
      name: file.name,
      mime: "image/png",
      size: file.size,
      width: canvas.width,
      height: canvas.height,
    });
    if (uploaded) {
      if (currentMedia?.url?.startsWith("blob:") && typeof URL !== "undefined" && URL.revokeObjectURL) {
        URL.revokeObjectURL(currentMedia.url);
      }
      onChange(uploaded);
      setIsDrawingOpen(false);
    }
  }, [currentMedia?.url, isAr, onChange, onError, uploader.actions]);

  const handleRemove = useCallback(() => {
    if (currentMedia?.url?.startsWith("blob:") && typeof URL !== "undefined" && URL.revokeObjectURL) {
      URL.revokeObjectURL(currentMedia.url);
    }
    onChange(null);
  }, [currentMedia?.url, onChange]);

  const activeError = localError ?? uploader.state.error ?? externalError ?? null;

  return (
    <div className="space-y-2">
      {!readOnly && !isDrawingOpen && (
        <div className="space-y-1">
          <button
            type="button"
            disabled={disabled || uploader.state.isUploading}
            onClick={() => setIsDrawingOpen(true)}
            aria-label={t("sk.media.openSignature", undefined, isAr ? "توقيع جديد" : "Add signature")}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 sk-text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <PenTool className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{currentMedia ? t("sk.media.replaceSignature", undefined, isAr ? "تغيير التوقيع" : "Replace signature") : t("sk.media.openSignature", undefined, isAr ? "توقيع جديد" : "Add signature")}</span>
          </button>
          <p className="sk-text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {isAr ? `الحد الأقصى ${maxSizeMB} ميجابايت` : `Max ${maxSizeMB} MB`}
          </p>
        </div>
      )}

      {!readOnly && isDrawingOpen && (
        <div className="space-y-2 p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900">
          <div className="rounded-lg border border-dashed border-slate-300 bg-white overflow-hidden">
            <Suspense
              fallback={
                <div className="h-40 flex items-center justify-center sk-text-xs text-slate-500">
                  {t("sk.media.loadingPad", undefined, isAr ? "جارٍ تحميل لوحة التوقيع..." : "Loading signature pad...")}
                </div>
              }
            >
              <LazySignatureCanvas
                ref={padRef}
                penColor="#0f172a"
                backgroundColor="#ffffff"
                canvasProps={{
                  className: "w-full h-40 touch-none",
                  "aria-label": isAr ? "مساحة رسم التوقيع" : "Signature drawing area",
                }}
              />
            </Suspense>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => padRef.current?.clear()}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 sk-text-xs font-medium"
            >
              <Eraser className="w-4 h-4" aria-hidden="true" />
              <span>{t("sk.media.clear", undefined, isAr ? "مسح" : "Clear")}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDrawingOpen(false)}
              className="sk-touch-target sk-focus-ring min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 sk-text-xs font-medium"
            >
              {t("sk.media.cancel", undefined, isAr ? "إلغاء" : "Cancel")}
            </button>
            <button
              type="button"
              disabled={uploader.state.isUploading}
              onClick={() => void handleSave()}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t("sk.media.saveSignature", undefined, isAr ? "حفظ التوقيع" : "Save signature")}</span>
            </button>
          </div>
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
          setLocalError(null);
          uploader.actions.clearError();
        }}
      />

      {currentMedia && (
        <SkMediaPreview
          value={currentMedia}
          kind="signature"
          readOnly={readOnly || disabled}
          isAr={isAr}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
};
