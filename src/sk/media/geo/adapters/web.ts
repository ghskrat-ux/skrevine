/** Web Geolocation adapter wrapping navigator.geolocation with strict preflight error handling. */
import {
  DEFAULT_SK_GEO_OPTIONS,
  skCreateGeoError,
  type SkGeoAdapter,
  type SkGeoError,
  type SkGeoOptions,
  type SkLocationValue,
} from "../types";

interface PolicyLike {
  allowsFeature?: (feature: string) => boolean;
}

function isLocalhostHostname(): boolean {
  if (typeof window === "undefined" || !window.location) return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function checkGeoPreflight(isAr: boolean): SkGeoError | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return skCreateGeoError("NOT_SUPPORTED", isAr);
  }

  const isSecure = window.isSecureContext !== false || isLocalhostHostname();
  if (!isSecure) {
    return skCreateGeoError("INSECURE_CONTEXT", isAr);
  }

  const doc = typeof document !== "undefined" ? (document as Document & {
    permissionsPolicy?: PolicyLike;
    featurePolicy?: PolicyLike;
  }) : undefined;
  const policy = doc?.permissionsPolicy ?? doc?.featurePolicy;
  if (policy && typeof policy.allowsFeature === "function") {
    try {
      if (!policy.allowsFeature("geolocation")) {
        return skCreateGeoError("PERMISSIONS_POLICY", isAr);
      }
    } catch {
      // Ignore policy inspection errors on non-standard browsers.
    }
  }

  if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
    return skCreateGeoError("NOT_SUPPORTED", isAr);
  }

  return null;
}

function mapNativeGeoError(err: GeolocationPositionError | unknown, isAr: boolean): SkGeoError {
  const e = err as { code?: number; message?: string };
  const msg = String(e?.message ?? "").toLowerCase();
  if (msg.includes("permissions policy") || msg.includes("permissions-policy") || msg.includes("feature policy")) {
    return skCreateGeoError("PERMISSIONS_POLICY", isAr, err);
  }
  if (msg.includes("secure origin") || msg.includes("only secure")) {
    return skCreateGeoError("INSECURE_CONTEXT", isAr, err);
  }
  if (e?.code === 1) return skCreateGeoError("PERMISSION_DENIED", isAr, err);
  if (e?.code === 2) return skCreateGeoError("POSITION_UNAVAILABLE", isAr, err);
  if (e?.code === 3) return skCreateGeoError("TIMEOUT", isAr, err);
  return skCreateGeoError("UNKNOWN", isAr, err);
}

function toLocationValue(pos: GeolocationPosition): SkLocationValue {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 0,
    timestamp: Number.isFinite(pos.timestamp) ? pos.timestamp : Date.now(),
  };
}

export const skWebGeoAdapter: SkGeoAdapter = {
  kind: "web",

  getCurrentPosition(options?: SkGeoOptions, isAr = true): Promise<SkLocationValue> {
    const preflight = checkGeoPreflight(isAr);
    if (preflight) return Promise.reject(preflight);

    const opts = {
      enableHighAccuracy: options?.enableHighAccuracy ?? DEFAULT_SK_GEO_OPTIONS.enableHighAccuracy,
      timeout: options?.timeout ?? DEFAULT_SK_GEO_OPTIONS.timeout,
      maximumAge: options?.maximumAge ?? DEFAULT_SK_GEO_OPTIONS.maximumAge,
    };

    return new Promise((resolve, reject) => {
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(toLocationValue(pos)),
          (err) => reject(mapNativeGeoError(err, isAr)),
          opts
        );
      } catch (err) {
        reject(mapNativeGeoError(err, isAr));
      }
    });
  },

  async watchPosition(
    onSuccess: (location: SkLocationValue) => void,
    onError: (error: SkGeoError) => void,
    options?: SkGeoOptions,
    isAr = true
  ): Promise<string | number> {
    const preflight = checkGeoPreflight(isAr);
    if (preflight) {
      throw preflight;
    }

    const opts = {
      enableHighAccuracy: options?.enableHighAccuracy ?? DEFAULT_SK_GEO_OPTIONS.enableHighAccuracy,
      timeout: options?.timeout ?? DEFAULT_SK_GEO_OPTIONS.timeout,
      maximumAge: options?.maximumAge ?? DEFAULT_SK_GEO_OPTIONS.maximumAge,
    };

    return navigator.geolocation.watchPosition(
      (pos) => onSuccess(toLocationValue(pos)),
      (err) => onError(mapNativeGeoError(err, isAr)),
      opts
    );
  },

  clearWatch(watchId: string | number): void {
    if (typeof navigator !== "undefined" && navigator.geolocation && typeof watchId === "number") {
      try {
        navigator.geolocation.clearWatch(watchId);
      } catch {
        // Ignore teardown errors.
      }
    }
  },
};
