/** Barcode/QR label generator & printable preview modal using dynamic imports of jsbarcode and qrcode. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Printer, QrCode, X } from "lucide-react";
import { SkCameraSheet } from "../ui/SkCameraSheet";
import "./print.css";
import type { SkLabelItem, SkLabelPrintOptions, SkMediaActionBaseProps } from "./types";

export interface SkLabelPrintProps extends SkMediaActionBaseProps {
  items: SkLabelItem[];
  options?: SkLabelPrintOptions;
}

const DEFAULT_WIDTH_MM = 50;
const DEFAULT_HEIGHT_MM = 30;

interface SingleLabelProps {
  item: SkLabelItem;
  format: NonNullable<SkLabelPrintOptions["format"]>;
  barcodeFormat: NonNullable<SkLabelPrintOptions["barcodeFormat"]>;
  widthMm: number;
  heightMm: number;
  showText: boolean;
}

const SkSingleLabel: React.FC<SingleLabelProps> = ({
  item,
  format,
  barcodeFormat,
  widthMm,
  heightMm,
  showText,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [qrUrl, setQrUrl] = useState<string>("");
  const [renderErr, setRenderErr] = useState(false);

  const safeCode = item.code.trim();

  useEffect(() => {
    let cancelled = false;
    setRenderErr(false);

    if ((format === "barcode" || format === "both") && safeCode && svgRef.current) {
      // Dynamic import keeps main bundle light until label printing is opened.
      // jsbarcode 3.12.3 (MIT, ~618KB unpacked) — needed because Canvas/DOM has no native 1D barcode encoder.
      void import("jsbarcode")
        .then((mod) => {
          if (cancelled || !svgRef.current) return;
          const JsBarcode = (mod.default ?? mod) as (
            el: SVGSVGElement,
            text: string,
            opts: Record<string, unknown>
          ) => void;
          JsBarcode(svgRef.current, safeCode, {
            format: barcodeFormat,
            displayValue: showText,
            fontSize: 10,
            margin: 2,
            height: format === "both" ? 26 : 42,
            width: 1.4,
          });
        })
        .catch(() => {
          if (!cancelled) setRenderErr(true);
        });
    }

    if ((format === "qr" || format === "both") && safeCode) {
      // Dynamic import keeps main bundle light until QR label printing is opened.
      // qrcode 1.5.4 (MIT, ~135KB unpacked) — needed because browsers have no native QR encoder API.
      void import("qrcode")
        .then((mod) => {
          const toDataURL = (mod.default?.toDataURL ?? mod.toDataURL) as (
            text: string,
            opts: Record<string, unknown>
          ) => Promise<string>;
          return toDataURL(safeCode, {
            width: format === "both" ? 90 : 128,
            margin: 1,
            errorCorrectionLevel: "M",
          });
        })
        .then((dataUrl) => {
          if (!cancelled) setQrUrl(dataUrl);
        })
        .catch(() => {
          if (!cancelled) setRenderErr(true);
        });
    } else {
      setQrUrl("");
    }

    return () => {
      cancelled = true;
    };
  }, [barcodeFormat, format, safeCode, showText]);

  return (
    <div
      className="sk-label-card rounded-md border border-dashed border-slate-300 bg-white text-slate-900 p-2 flex flex-col items-center justify-center gap-1"
      style={{ width: `${widthMm}mm`, minHeight: `${heightMm}mm` }}
    >
      {item.title && (
        <div className="sk-text-xs font-bold leading-tight truncate max-w-full">{item.title}</div>
      )}
      <div className="flex items-center justify-center gap-2 max-w-full">
        {(format === "barcode" || format === "both") && (
          <svg ref={svgRef} className="max-w-full h-auto" aria-label={safeCode} />
        )}
        {(format === "qr" || format === "both") && qrUrl && (
          <img
            src={qrUrl}
            alt={safeCode}
            className={format === "both" ? "w-11 h-11 object-contain" : "w-16 h-16 object-contain"}
          />
        )}
      </div>
      {renderErr && <span className="sk-text-xs font-mono">{safeCode}</span>}
      {item.subtitle && (
        <div className="sk-text-xs text-slate-600 leading-tight truncate max-w-full">
          {item.subtitle}
        </div>
      )}
    </div>
  );
};

export const SkLabelPrint: React.FC<SkLabelPrintProps> = ({
  items,
  options,
  disabled = false,
  isAr = true,
  label,
  compact = false,
  className = "",
  onResult,
}) => {
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  const [widthMm, setWidthMm] = useState(options?.widthMm ?? DEFAULT_WIDTH_MM);
  const [heightMm, setHeightMm] = useState(options?.heightMm ?? DEFAULT_HEIGHT_MM);
  const [copies, setCopies] = useState(Math.max(1, options?.copies ?? 1));
  const [format, setFormat] = useState<NonNullable<SkLabelPrintOptions["format"]>>(
    options?.format ?? "both"
  );

  const expandedItems = useMemo(() => {
    const out: Array<{ key: string; item: SkLabelItem }> = [];
    items.forEach((item, idx) => {
      if (!item.code?.trim()) return;
      const count = Math.max(1, Math.min(50, item.copies ?? copies));
      for (let c = 0; c < count; c += 1) {
        out.push({ key: `${idx}-${c}-${item.code}`, item });
      }
    });
    return out;
  }, [copies, items]);

  const handlePrint = useCallback(() => {
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
      onResult?.({ ok: true, action: "label", method: "window.print" });
    } else {
      onResult?.({
        ok: false,
        action: "label",
        method: "unsupported",
        message: isAr ? "الطباعة غير متاحة" : "Print unavailable",
      });
    }
  }, [isAr, onResult]);

  const buttonLabel = label ?? t("sk.actions.printLabels", undefined, isAr ? "طباعة ملصقات" : "Print labels");

  return (
    <>
      <button
        type="button"
        disabled={disabled || items.length === 0}
        onClick={() => setOpen(true)}
        aria-label={buttonLabel}
        title={buttonLabel}
        className={`sk-no-print sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 sk-text-xs font-medium disabled:opacity-50 ${className}`}
      >
        <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
        {!compact && <span>{buttonLabel}</span>}
      </button>

      <SkCameraSheet
        isOpen={open}
        title={buttonLabel}
        onClose={() => setOpen(false)}
        isAr={isAr}
        footer={
          <div className="sk-no-print flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white sk-text-xs font-medium"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>{t("sk.actions.print", undefined, isAr ? "طباعة" : "Print")}</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-600 bg-slate-800 text-white sk-text-xs font-medium"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>{t("sk.media.close", undefined, isAr ? "إغلاق" : "Close")}</span>
            </button>
          </div>
        }
      >
        <div className="w-full max-w-3xl space-y-4">
          <div className="sk-no-print grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900 p-3 rounded-xl border border-slate-700">
            <label className="flex flex-col gap-1 sk-text-xs text-slate-200">
              <span>{isAr ? "العرض (مم)" : "Width (mm)"}</span>
              <input
                type="number"
                min={20}
                max={200}
                value={widthMm}
                onChange={(e) => setWidthMm(Math.max(20, Number(e.target.value) || DEFAULT_WIDTH_MM))}
                className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 border border-slate-600 text-white"
              />
            </label>
            <label className="flex flex-col gap-1 sk-text-xs text-slate-200">
              <span>{isAr ? "الارتفاع (مم)" : "Height (mm)"}</span>
              <input
                type="number"
                min={15}
                max={200}
                value={heightMm}
                onChange={(e) => setHeightMm(Math.max(15, Number(e.target.value) || DEFAULT_HEIGHT_MM))}
                className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 border border-slate-600 text-white"
              />
            </label>
            <label className="flex flex-col gap-1 sk-text-xs text-slate-200">
              <span>{isAr ? "النسخ" : "Copies"}</span>
              <input
                type="number"
                min={1}
                max={50}
                value={copies}
                onChange={(e) => setCopies(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 border border-slate-600 text-white"
              />
            </label>
            <label className="flex flex-col gap-1 sk-text-xs text-slate-200">
              <span>{isAr ? "النوع" : "Format"}</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as NonNullable<SkLabelPrintOptions["format"]>)}
                className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 border border-slate-600 text-white"
              >
                <option value="both">{isAr ? "باركود + QR" : "Barcode + QR"}</option>
                <option value="barcode">{isAr ? "باركود فقط" : "Barcode only"}</option>
                <option value="qr">{isAr ? "QR فقط" : "QR only"}</option>
              </select>
            </label>
          </div>

          <div className="sk-label-sheet flex flex-wrap justify-center gap-3 p-4 rounded-xl bg-white text-slate-900">
            {expandedItems.map(({ key, item }) => (
              <SkSingleLabel
                key={key}
                item={item}
                format={format}
                barcodeFormat={options?.barcodeFormat ?? "CODE128"}
                widthMm={widthMm}
                heightMm={heightMm}
                showText={options?.showText ?? true}
              />
            ))}
          </div>
        </div>
      </SkCameraSheet>
    </>
  );
};
