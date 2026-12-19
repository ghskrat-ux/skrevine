/** Reusable scan button attachable to any input, search box, column filter, or lookup target. */
import React, { useCallback, useId, useMemo, useRef } from "react";
import { useTranslate } from "@refinedev/core";
import { Image as ImageIcon, QrCode } from "lucide-react";
import { SkCameraSheet } from "../ui/SkCameraSheet";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { skUseScanTarget } from "./skUseScanTarget";
import type { SkScanConfig, SkScanResolveResult, SkScanTargetConfig } from "./types";

export interface SkScanButtonProps<TData = Record<string, unknown>> {
  target?: SkScanTargetConfig<TData>;
  targetRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  targetKey?: string;
  scanConfig?: SkScanConfig;
  onScanned?: (code: string, result: SkScanResolveResult<TData>) => void;
  disabled?: boolean;
  isAr?: boolean;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function SkScanButton<TData = Record<string, unknown>>({
  target,
  targetRef,
  targetKey,
  scanConfig,
  onScanned,
  disabled = false,
  isAr = true,
  label,
  compact = true,
  className = "",
}: SkScanButtonProps<TData>) {
  const t = useTranslate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const scannerId = `sk-scan-target-${useId().replace(/:/g, "")}`;

  const resolvedTarget = useMemo<SkScanTargetConfig<TData>>(() => {
    if (target) {
      return {
        ...target,
        targetRef: target.targetRef ?? targetRef,
        targetKey: target.targetKey ?? targetKey,
        mode: target.mode ?? scanConfig?.mode,
        continuous: target.continuous ?? scanConfig?.continuous,
        formats: target.formats ?? scanConfig?.formats,
        onMatch: target.onMatch ?? scanConfig?.onMatch,
        onNoMatch: target.onNoMatch ?? scanConfig?.onNoMatch,
        matchKey: target.matchKey ?? scanConfig?.matchKey,
        facing: target.facing ?? scanConfig?.facing,
        appendSeparator: target.appendSeparator ?? scanConfig?.appendSeparator,
      };
    }
    return {
      type: scanConfig?.type ?? (onScanned ? "callback" : "field"),
      targetRef,
      targetKey: targetKey ?? scanConfig?.targetKey,
      mode: scanConfig?.mode,
      continuous: scanConfig?.continuous,
      formats: scanConfig?.formats,
      onMatch: scanConfig?.onMatch,
      onNoMatch: scanConfig?.onNoMatch,
      matchKey: scanConfig?.matchKey,
      facing: scanConfig?.facing,
      appendSeparator: scanConfig?.appendSeparator,
      onCallback: onScanned,
    };
  }, [onScanned, scanConfig, target, targetKey, targetRef]);

  const scan = skUseScanTarget({
    target: resolvedTarget,
    isAr,
    onResult: (res) => {
      if (target && onScanned && res.sanitizedCode) {
        onScanned(res.sanitizedCode, res);
      }
    },
  });

  const handleOpen = useCallback(() => {
    scan.actions.open();
    window.setTimeout(() => {
      void scan.actions.startLive(scannerId, videoRef.current);
    }, 60);
  }, [scan.actions, scannerId]);

  const buttonLabel =
    label ?? t("sk.media.scanBarcode", undefined, isAr ? "مسح باركود" : "Scan barcode");

  const feedbackMessage =
    scan.state.lastResult &&
    (scan.state.lastResult.actionTaken === "no_match_alert" ||
      scan.state.lastResult.actionTaken === "no_match_create")
      ? scan.state.lastResult.message
      : null;

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        aria-label={buttonLabel}
        title={buttonLabel}
        className={`sk-touch-target sk-focus-ring shrink-0 inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] px-2 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 sk-text-xs font-medium hover:bg-sky-100 dark:hover:bg-sky-900/50 disabled:opacity-50 ${className}`}
      >
        <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
        {!compact && <span>{buttonLabel}</span>}
      </button>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void scan.actions.scanFile(file);
          e.target.value = "";
        }}
      />

      <SkCameraSheet
        isOpen={scan.state.isOpen}
        title={
          scan.state.continuous
            ? t("sk.media.continuousScannerTitle", undefined, isAr ? "مسح متتابع (باركود / QR)" : "Continuous Barcode / QR Scanner")
            : t("sk.media.scannerTitle", undefined, isAr ? "مسح الباركود أو رمز QR" : "Scan Barcode / QR Code")
        }
        onClose={scan.actions.close}
        isAr={isAr}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {scan.state.continuous && scan.state.scannedCount > 0 && (
              <span className="sk-text-xs font-mono tabular-nums text-emerald-300 px-2">
                {isAr ? `تم مسح ${scan.state.scannedCount}` : `Scanned ${scan.state.scannedCount}`}
              </span>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-600 bg-slate-800 text-white sk-text-xs font-medium hover:bg-slate-700"
            >
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
              <span>{t("sk.media.scanFromImage", undefined, isAr ? "قراءة من صورة" : "Scan from image")}</span>
            </button>
          </div>
        }
      >
        <div className="w-full max-w-md space-y-3">
          <div className="relative rounded-xl overflow-hidden bg-black border border-slate-700 aspect-square flex items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div id={scannerId} className="absolute inset-0 w-full h-full" />
          </div>
          {scan.state.error && <SkMediaErrorBanner error={scan.state.error} isAr={isAr} />}
          {feedbackMessage && (
            <div
              role="status"
              className="px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-950/60 sk-text-xs text-amber-100 text-center"
            >
              {feedbackMessage}
            </div>
          )}
          <p className="text-center sk-text-xs text-slate-300">
            {scan.state.continuous
              ? t("sk.media.continuousScannerHint", undefined, isAr ? "يمكنك مسح أكثر من رمز تباعاً، ثم إغلاق النافذة عند الانتهاء." : "Scan multiple codes sequentially, then close when finished.")
              : t("sk.media.scannerHint", undefined, isAr ? "وجّه الكاميرا نحو الرمز. يتم حفظ النص فقط ولا يُنفّذ تلقائياً." : "Point the camera at a code. Value is stored as raw text only.")}
          </p>
        </div>
      </SkCameraSheet>
    </>
  );
}
