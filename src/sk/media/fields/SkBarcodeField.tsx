/** Barcode/QR field with fullscreen camera scanner, image fallback, and raw-text manual input. */
import React, { useCallback, useId, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Image as ImageIcon, QrCode } from "lucide-react";
import { skUseBarcodeScanner } from "../hooks/skUseBarcodeScanner";
import { skApplyScanMode, skSanitizeScannedValue } from "../targets/resolveTarget";
import type { SkMediaFieldProps } from "../types";
import { SkCameraSheet } from "../ui/SkCameraSheet";
import { SkMediaErrorBanner } from "../ui/SkMediaError";

export const SkBarcodeField: React.FC<SkMediaFieldProps> = ({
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const scannerId = `sk-barcode-${useId().replace(/:/g, "")}`;

  const textValue = typeof value === "string" ? value : "";

  const handleDetected = useCallback(
    (code: string) => {
      const cleaned = skSanitizeScannedValue(code);
      if (!cleaned) return;
      const mode = options?.scan?.mode ?? "replace";
      const next = skApplyScanMode(
        textValue,
        cleaned,
        mode,
        options?.scan?.appendSeparator ?? " "
      );
      onChange(next);
      if (!options?.scan?.continuous) {
        setSheetOpen(false);
      }
      onError?.(null);
    },
    [onChange, onError, options?.scan?.appendSeparator, options?.scan?.continuous, options?.scan?.mode, textValue]
  );

  const scanner = skUseBarcodeScanner({
    facing: options?.scan?.facing ?? options?.facing ?? "environment",
    formats: options?.scan?.formats,
    continuous: Boolean(options?.scan?.continuous),
    isAr,
    onDetected: handleDetected,
  });

  const openScanner = useCallback(() => {
    setSheetOpen(true);
    window.setTimeout(() => {
      void scanner.actions.startLive(scannerId, videoRef.current);
    }, 60);
  }, [scanner.actions, scannerId]);

  const closeScanner = useCallback(() => {
    setSheetOpen(false);
    void scanner.actions.stop();
  }, [scanner.actions]);

  const activeError = scanner.state.error ?? externalError ?? null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={textValue}
          disabled={disabled}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("sk.media.barcodePlaceholder", undefined, isAr ? "أدخل الرمز يدوياً أو امسحه..." : "Enter code or scan...")}
          aria-label={t("sk.media.barcodeInput", undefined, isAr ? "قيمة الباركود أو QR" : "Barcode or QR value")}
          className="sk-focus-ring flex-1 min-w-0 px-3 py-2 min-h-[44px] sk-text-sm font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 read-only:bg-slate-100 disabled:bg-slate-100"
        />

        {!readOnly && (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={openScanner}
              aria-label={t("sk.media.scanBarcode", undefined, isAr ? "مسح باركود" : "Scan barcode")}
              className="sk-touch-target sk-focus-ring shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-100 sk-text-xs font-medium hover:bg-sky-100 disabled:opacity-50"
            >
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t("sk.media.scan", undefined, isAr ? "مسح" : "Scan")}</span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void scanner.actions.scanFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileRef.current?.click()}
              aria-label={t("sk.media.scanFromImage", undefined, isAr ? "قراءة من صورة" : "Scan from image")}
              title={t("sk.media.scanFromImage", undefined, isAr ? "قراءة من صورة" : "Scan from image")}
              className="sk-touch-target sk-focus-ring shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-50"
            >
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      <SkMediaErrorBanner
        error={activeError}
        isAr={isAr}
        onDismiss={() => {
          scanner.actions.clearError();
          onError?.(null);
        }}
      />

      <SkCameraSheet
        isOpen={sheetOpen}
        title={t("sk.media.scannerTitle", undefined, isAr ? "مسح الباركود أو رمز QR" : "Scan Barcode / QR Code")}
        onClose={closeScanner}
        isAr={isAr}
        footer={
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-600 bg-slate-800 text-white sk-text-xs font-medium hover:bg-slate-700"
          >
            <ImageIcon className="w-4 h-4" aria-hidden="true" />
            <span>{t("sk.media.scanFromImage", undefined, isAr ? "قراءة من صورة" : "Scan from image")}</span>
          </button>
        }
      >
        <div className="w-full max-w-md space-y-3">
          <div className="relative rounded-xl overflow-hidden bg-black border border-slate-700 aspect-square flex items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div id={scannerId} className="absolute inset-0 w-full h-full" />
          </div>
          {scanner.state.error && (
            <SkMediaErrorBanner error={scanner.state.error} isAr={isAr} />
          )}
          <p className="text-center sk-text-xs text-slate-300">
            {t("sk.media.scannerHint", undefined, isAr ? "وجّه الكاميرا نحو الرمز. يتم حفظ النص فقط ولا يُنفّذ تلقائياً." : "Point the camera at a code. Value is stored as raw text only.")}
          </p>
        </div>
      </SkCameraSheet>
    </div>
  );
};
