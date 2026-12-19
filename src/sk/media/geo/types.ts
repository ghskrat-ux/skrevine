/** Shared geolocation types, defaults, validation, and safe map URL helpers. */

export interface SkLocationValue {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export type SkGeoErrorCode =
  | "PERMISSION_DENIED"
  | "POSITION_UNAVAILABLE"
  | "TIMEOUT"
  | "INSECURE_CONTEXT"
  | "PERMISSIONS_POLICY"
  | "NOT_SUPPORTED"
  | "UNKNOWN";

export interface SkGeoError {
  code: SkGeoErrorCode;
  message: string;
  recoverable: boolean;
  cause?: unknown;
}

export interface SkGeoOptions {
  enableHighAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number;
  watch?: boolean;
}

export const DEFAULT_SK_GEO_OPTIONS: Required<SkGeoOptions> = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 60_000,
  watch: false,
};

export interface SkGeoAdapter {
  readonly kind: "web" | "capacitor";
  getCurrentPosition: (
    options?: SkGeoOptions,
    isAr?: boolean
  ) => Promise<SkLocationValue>;
  watchPosition: (
    onSuccess: (location: SkLocationValue) => void,
    onError: (error: SkGeoError) => void,
    options?: SkGeoOptions,
    isAr?: boolean
  ) => Promise<string | number>;
  clearWatch: (watchId: string | number) => Promise<void> | void;
}

export function skIsLocationValue(value: unknown): value is SkLocationValue {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.lat === "number" &&
    Number.isFinite(v.lat) &&
    v.lat >= -90 &&
    v.lat <= 90 &&
    typeof v.lng === "number" &&
    Number.isFinite(v.lng) &&
    v.lng >= -180 &&
    v.lng <= 180 &&
    typeof v.accuracy === "number" &&
    Number.isFinite(v.accuracy) &&
    v.accuracy >= 0 &&
    typeof v.timestamp === "number" &&
    Number.isFinite(v.timestamp)
  );
}

export function skParseLocationValue(value: unknown): SkLocationValue | null {
  if (skIsLocationValue(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (skIsLocationValue(parsed)) return parsed;
    } catch {
      const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (match) {
        const lat = Number(match[1]);
        const lng = Number(match[2]);
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          return { lat, lng, accuracy: 0, timestamp: Date.now() };
        }
      }
    }
  }
  return null;
}

export function skFormatCoords(location: Pick<SkLocationValue, "lat" | "lng">, digits = 5): string {
  return `${location.lat.toFixed(digits)}, ${location.lng.toFixed(digits)}`;
}

export function skSafeMapUrl(location: Pick<SkLocationValue, "lat" | "lng">): string {
  if (
    !Number.isFinite(location.lat) ||
    !Number.isFinite(location.lng) ||
    location.lat < -90 ||
    location.lat > 90 ||
    location.lng < -180 ||
    location.lng > 180
  ) {
    return "";
  }
  const lat = encodeURIComponent(location.lat.toFixed(6));
  const lng = encodeURIComponent(location.lng.toFixed(6));
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

export function skCreateGeoError(
  code: SkGeoErrorCode,
  isAr = true,
  cause?: unknown
): SkGeoError {
  const messages: Record<SkGeoErrorCode, { ar: string; en: string; recoverable: boolean }> = {
    PERMISSION_DENIED: {
      ar: "تم رفض إذن تحديد الموقع. اسمح بالوصول من إعدادات المتصفح أو أدخل الإحداثيات يدوياً.",
      en: "Location permission was denied. Enable it in browser settings or enter coordinates manually.",
      recoverable: true,
    },
    POSITION_UNAVAILABLE: {
      ar: "تعذّر تحديد الموقع حالياً. تأكد من تفعيل خدمة الموقع أو أدخل الإحداثيات يدوياً.",
      en: "Position is currently unavailable. Check device location services or enter coordinates manually.",
      recoverable: true,
    },
    TIMEOUT: {
      ar: "انتهت مهلة تحديد الموقع. أعد المحاولة في مكان أوضح إشارة أو أدخل الإحداثيات يدوياً.",
      en: "Location request timed out. Retry in an area with better signal or enter coordinates manually.",
      recoverable: true,
    },
    INSECURE_CONTEXT: {
      ar: "تحديد الموقع يتطلب اتصالاً آمناً (HTTPS أو localhost). يمكنك إدخال الإحداثيات يدوياً.",
      en: "Geolocation requires a secure context (HTTPS or localhost). You can enter coordinates manually.",
      recoverable: false,
    },
    PERMISSIONS_POLICY: {
      ar: "ميزة تحديد الموقع محظورة بواسطة سياسة الصلاحيات (Permissions-Policy). أدخل الإحداثيات يدوياً.",
      en: "Geolocation is blocked by Permissions-Policy. Enter coordinates manually.",
      recoverable: false,
    },
    NOT_SUPPORTED: {
      ar: "المتصفح أو الجهاز الحالي لا يدعم تحديد الموقع. يمكنك إدخال الإحداثيات يدوياً.",
      en: "Geolocation is not supported by this browser or device. You can enter coordinates manually.",
      recoverable: false,
    },
    UNKNOWN: {
      ar: "حدث خطأ غير متوقع أثناء تحديد الموقع. يمكنك إدخال الإحداثيات يدوياً.",
      en: "An unexpected error occurred while reading location. You can enter coordinates manually.",
      recoverable: true,
    },
  };
  const info = messages[code] ?? messages.UNKNOWN;
  return {
    code,
    message: isAr ? info.ar : info.en,
    recoverable: info.recoverable,
    cause,
  };
}
