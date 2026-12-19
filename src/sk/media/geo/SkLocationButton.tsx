/** Standalone on-demand geolocation trigger button with >= 44px touch target. */
import React from "react";
import { Loader2, MapPin, Square } from "lucide-react";

export interface SkLocationButtonProps {
  onClick: () => void;
  loading?: boolean;
  watching?: boolean;
  onStopWatch?: () => void;
  disabled?: boolean;
  label?: string;
  isAr?: boolean;
  compact?: boolean;
  className?: string;
}

export const SkLocationButton: React.FC<SkLocationButtonProps> = ({
  onClick,
  loading = false,
  watching = false,
  onStopWatch,
  disabled = false,
  label,
  isAr = true,
  compact = false,
  className = "",
}) => {
  const isStopping = watching && Boolean(onStopWatch);
  const text =
    label ??
    (isStopping
      ? isAr
        ? "إيقاف التتبع"
        : "Stop tracking"
      : loading
      ? isAr
        ? "جارٍ التحديد..."
        : "Locating..."
      : isAr
      ? "تحديد الموقع"
      : "Get Location");

  return (
    <button
      type="button"
      disabled={disabled || (loading && !isStopping)}
      onClick={isStopping ? onStopWatch : onClick}
      aria-label={text}
      title={text}
      className={`sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg border sk-text-xs font-medium transition-colors disabled:opacity-50 ${
        isStopping
          ? "border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 hover:bg-rose-100"
          : "border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-100 hover:bg-sky-100 dark:hover:bg-sky-900/60"
      } ${className}`}
    >
      {loading && !isStopping ? (
        <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : isStopping ? (
        <Square className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
      ) : (
        <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      {!compact && <span className="whitespace-nowrap">{text}</span>}
    </button>
  );
};
