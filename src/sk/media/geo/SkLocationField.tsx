/** Geolocation field returning { lat, lng, accuracy, timestamp } with accuracy, map link, clear, and manual fallback. */
import React, { useEffect, useState } from "react";
import { ExternalLink, MapPin, Pencil, Trash2 } from "lucide-react";
import type { SkMediaFieldProps } from "../types";
import { SkMediaErrorBanner } from "../ui/SkMediaError";
import { SkLocationButton } from "./SkLocationButton";
import { skUseGeolocation } from "./skUseGeolocation";
import {
  skFormatCoords,
  skParseLocationValue,
  skSafeMapUrl,
  type SkGeoAdapter,
  type SkGeoOptions,
  type SkLocationValue,
} from "./types";

export interface SkLocationFieldProps extends SkMediaFieldProps {
  geoOptions?: SkGeoOptions;
  adapter?: SkGeoAdapter;
}

export const SkLocationField: React.FC<SkLocationFieldProps> = ({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  isAr = true,
  error: externalError,
  onError,
  geoOptions,
  adapter,
  options,
}) => {
  const parsedValue = skParseLocationValue(value);
  const [manualOpen, setManualOpen] = useState(false);
  const [latDraft, setLatDraft] = useState(parsedValue ? String(parsedValue.lat) : "");
  const [lngDraft, setLngDraft] = useState(parsedValue ? String(parsedValue.lng) : "");
  const [manualError, setManualError] = useState<string | null>(null);

  const mergedGeoOptions: SkGeoOptions = geoOptions ?? options?.geo ?? {};

  const geo = skUseGeolocation({
    enabled: !disabled && !readOnly,
    initialValue: parsedValue,
    enableHighAccuracy: mergedGeoOptions.enableHighAccuracy,
    timeout: mergedGeoOptions.timeout,
    maximumAge: mergedGeoOptions.maximumAge,
    watch: mergedGeoOptions.watch,
    isAr,
    adapter,
    onLocation: (next) => {
      setLatDraft(String(next.lat));
      setLngDraft(String(next.lng));
      setManualError(null);
      onChange(next);
    },
    onError: (err) => {
      if (err) {
        setManualOpen(true);
        onError?.({
          code: err.code === "TIMEOUT" || err.code === "POSITION_UNAVAILABLE" ? "UNKNOWN" : err.code === "PERMISSIONS_POLICY" ? "PERMISSION_DENIED" : err.code,
          message: err.message,
          recoverable: err.recoverable,
          cause: err.cause,
        });
      } else {
        onError?.(null);
      }
    },
  });

  useEffect(() => {
    if (parsedValue) {
      setLatDraft(String(parsedValue.lat));
      setLngDraft(String(parsedValue.lng));
    }
  }, [parsedValue?.lat, parsedValue?.lng]);

  const current: SkLocationValue | null = parsedValue;
  const mapUrl = current ? skSafeMapUrl(current) : "";
  const activeError = geo.state.error?.message ?? externalError ?? manualError ?? null;

  const handleApplyManual = () => {
    const lat = Number(latDraft.trim());
    const lng = Number(lngDraft.trim());
    if (
      !latDraft.trim() ||
      !lngDraft.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setManualError(
        isAr
          ? "أدخل خط عرض صالح (-90 إلى 90) وخط طول صالح (-180 إلى 180)."
          : "Enter a valid latitude (-90 to 90) and longitude (-180 to 180)."
      );
      return;
    }
    const next = geo.actions.setManual(lat, lng, 0);
    if (next) {
      setManualError(null);
      setManualOpen(false);
    }
  };

  const handleClear = () => {
    geo.actions.clear();
    setLatDraft("");
    setLngDraft("");
    setManualError(null);
    onChange(null);
  };

  return (
    <div className="space-y-2 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        {!readOnly && (
          <>
            <SkLocationButton
              onClick={() => void geo.actions.locate()}
              loading={geo.state.loading}
              watching={geo.state.watching}
              onStopWatch={mergedGeoOptions.watch ? () => void geo.actions.stopWatch() : undefined}
              disabled={disabled}
              isAr={isAr}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => setManualOpen((v) => !v)}
              aria-expanded={manualOpen}
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 sk-text-xs font-medium disabled:opacity-50"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? "إدخال يدوي" : "Manual"}</span>
            </button>
          </>
        )}

        {current && !readOnly && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleClear}
            aria-label={isAr ? "مسح الموقع" : "Clear location"}
            className="sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 sk-text-xs font-medium disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isAr ? "مسح" : "Clear"}</span>
          </button>
        )}
      </div>

      {current && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 sk-text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <div className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                {skFormatCoords(current)}
              </div>
              <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                {current.accuracy > 0
                  ? isAr
                    ? `الدقة: ±${Math.round(current.accuracy)} م`
                    : `Accuracy: ±${Math.round(current.accuracy)} m`
                  : isAr
                  ? "إدخال يدوي"
                  : "Manual entry"}
              </div>
            </div>
          </div>

          {mapUrl && (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sk-touch-target sk-focus-ring inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 hover:bg-sky-50 font-medium whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? "فتح الخريطة" : "Open map"}</span>
            </a>
          )}
        </div>
      )}

      <SkMediaErrorBanner
        error={activeError}
        isAr={isAr}
        onRetry={geo.state.error?.recoverable ? () => void geo.actions.locate() : undefined}
        onDismiss={() => {
          geo.actions.clearError();
          setManualError(null);
        }}
      />

      {manualOpen && !readOnly && (
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1 sk-text-xs">
              <span className="block font-medium text-slate-700 dark:text-slate-200">
                {isAr ? "خط العرض (lat)" : "Latitude (lat)"}
              </span>
              <input
                type="number"
                step="any"
                min={-90}
                max={90}
                dir="ltr"
                value={latDraft}
                disabled={disabled}
                onChange={(e) => setLatDraft(e.target.value)}
                placeholder="24.7136"
                className="sk-focus-ring w-full min-h-[44px] px-3 py-2 font-mono tabular-nums sk-text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 sk-text-xs">
              <span className="block font-medium text-slate-700 dark:text-slate-200">
                {isAr ? "خط الطول (lng)" : "Longitude (lng)"}
              </span>
              <input
                type="number"
                step="any"
                min={-180}
                max={180}
                dir="ltr"
                value={lngDraft}
                disabled={disabled}
                onChange={(e) => setLngDraft(e.target.value)}
                placeholder="46.6753"
                className="sk-focus-ring w-full min-h-[44px] px-3 py-2 font-mono tabular-nums sk-text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="sk-touch-target sk-focus-ring min-h-[44px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 sk-text-xs text-slate-600 dark:text-slate-300"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="button"
              onClick={handleApplyManual}
              className="sk-touch-target sk-focus-ring min-h-[44px] px-4 py-1.5 rounded-lg bg-sky-600 text-white sk-text-xs font-semibold hover:bg-sky-700"
            >
              {isAr ? "حفظ الإحداثيات" : "Save coordinates"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
