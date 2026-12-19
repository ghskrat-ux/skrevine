/** File upload field powered by react-dropzone with validation, progress, and safe metadata storage. */
import React, { useCallback, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useTranslate } from "@refinedev/core";
import { Upload } from "lucide-react";
import { skUseUpload } from "../hooks/skUseUpload";
import {
  skIsMediaValue,
  type SkMediaError,
  type SkMediaFieldProps,
  type SkMediaValue,
} from "../types";
import { skBuildAcceptMap, skResolveEffectiveMaxSizeMB, skValidateFile } from "../utils/validateFile";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { SkMediaPreview, SkUploadProgressBar } from "../ui/SkMediaPreview";

export const SkFileField: React.FC<SkMediaFieldProps> = ({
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
  const [localError, setLocalError] = useState<SkMediaError | null>(null);
  const multiple = Boolean(options?.multiple);
  const maxSizeMB = skResolveEffectiveMaxSizeMB(options?.maxSizeMB, options?.storage?.maxSizeMB, 10);

  const uploader = skUseUpload({
    uploadUrl: options?.uploadUrl,
    storage: options?.storage,
    maxSizeMB,
    getHeaders: options?.getHeaders,
    onUpload: options?.onUpload,
    isAr,
  });

  const items = useMemo<SkMediaValue[]>(() => {
    if (Array.isArray(value)) return value.filter(skIsMediaValue);
    if (skIsMediaValue(value)) return [value];
    return [];
  }, [value]);

  const setErr = useCallback(
    (err: SkMediaError | null) => {
      setLocalError(err);
      onError?.(err);
    },
    [onError]
  );

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (disabled || readOnly || files.length === 0) return;
      setErr(null);
      const selected = multiple ? files : [files[0]];
      const uploaded: SkMediaValue[] = [];

      for (const file of selected) {
        const check = skValidateFile(file, {
          accept: options?.accept,
          allowedExtensions: options?.allowedExtensions,
          maxSizeMB,
          isAr,
        });
        if (!check.valid) {
          setErr(check.error);
          return;
        }
        const meta = await uploader.actions.upload(file, {
          name: file.name,
          mime: file.type || "application/octet-stream",
          size: file.size,
        });
        if (meta) uploaded.push(meta);
      }

      if (uploaded.length === 0) return;
      onChange(multiple ? [...items, ...uploaded] : uploaded[0]);
    },
    [
      disabled,
      isAr,
      items,
      maxSizeMB,
      multiple,
      onChange,
      options?.accept,
      options?.allowedExtensions,
      readOnly,
      setErr,
      uploader.actions,
    ]
  );

  const acceptMap = useMemo(() => skBuildAcceptMap(options?.accept), [options?.accept]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (accepted) => {
      void handleFiles(accepted);
    },
    multiple,
    disabled: disabled || readOnly || uploader.state.isUploading,
    accept: acceptMap,
  });

  const handleRemove = useCallback(
    (idx: number) => {
      const removed = items[idx];
      if (removed?.url?.startsWith("blob:") && typeof URL !== "undefined" && URL.revokeObjectURL) {
        URL.revokeObjectURL(removed.url);
      }
      if (multiple) {
        onChange(items.filter((_, i) => i !== idx));
      } else {
        onChange(null);
      }
    },
    [items, multiple, onChange]
  );

  const activeError = localError ?? uploader.state.error ?? externalError ?? null;

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div
          {...getRootProps()}
          className={`sk-touch-target sk-focus-ring border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
            isDragActive
              ? "border-sky-500 bg-sky-50 dark:bg-sky-950/40"
              : "border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800/40 hover:border-sky-400"
          } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          <input {...getInputProps()} />
          <Upload className="w-5 h-5 mx-auto mb-1.5 text-slate-500" aria-hidden="true" />
          <p className="sk-text-xs font-medium text-slate-700 dark:text-slate-200">
            {t("sk.media.dropFile", undefined, isAr ? "اسحب الملف هنا أو اضغط للاختيار" : "Drop a file here or click to browse")}
          </p>
          <p className="sk-text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {isAr ? `الحد الأقصى ${maxSizeMB} ميجابايت` : `Max ${maxSizeMB} MB`}
          </p>
        </div>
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

      {items.map((item, idx) => (
        <SkMediaPreview
          key={`${item.url}-${idx}`}
          value={item}
          kind="file"
          readOnly={readOnly || disabled}
          isAr={isAr}
          onRemove={() => handleRemove(idx)}
        />
      ))}
    </div>
  );
};
