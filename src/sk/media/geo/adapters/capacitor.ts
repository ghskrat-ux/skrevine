/** Native Capacitor Geolocation adapter loaded dynamically only when running in a native shell. */
import { skCreateGeoError, type SkGeoAdapter, type SkGeoError, type SkGeoOptions, type SkLocationValue, DEFAULT_SK_GEO_OPTIONS } from "../types";
import { skWebGeoAdapter } from "./web";

interface CapacitorGeolocationModule {
  Geolocation?: {
    requestPermissions?: () => Promise<{ location?: string; coarseLocation?: string }>;
    getCurrentPosition: (options?: {
      enableHighAccuracy?: boolean;
      timeout?: number;
      maximumAge?: number;
    }) => Promise<{
      coords: { latitude: number; longitude: number; accuracy: number };
      timestamp: number;
    }>;
    watchPosition?: (
      options: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number },
      callback: (
        position: {
          coords: { latitude: number; longitude: number; accuracy: number };
          timestamp: number;
        } | null,
        err?: unknown
      ) => void
    ) => Promise<string>;
    clearWatch?: (options: { id: string }) => Promise<void>;
  };
}

async function importOptional<T>(moduleName: string): Promise<T | null> {
  try {
    return (await import(/* @vite-ignore */ moduleName)) as T;
  } catch {
    return null;
  }
}

function mapCapacitorGeoError(err: unknown, isAr: boolean): SkGeoError {
  const msg = String((err as { message?: string })?.message ?? err ?? "").toLowerCase();
  if (msg.includes("denied") || msg.includes("permission")) {
    return skCreateGeoError("PERMISSION_DENIED", isAr, err);
  }
  if (msg.includes("timeout")) {
    return skCreateGeoError("TIMEOUT", isAr, err);
  }
  if (msg.includes("unavailable") || msg.includes("disabled")) {
    return skCreateGeoError("POSITION_UNAVAILABLE", isAr, err);
  }
  return skCreateGeoError("UNKNOWN", isAr, err);
}

export const skCapacitorGeoAdapter: SkGeoAdapter = {
  kind: "capacitor",

  async getCurrentPosition(options?: SkGeoOptions, isAr = true): Promise<SkLocationValue> {
    const mod = await importOptional<CapacitorGeolocationModule>("@capacitor/geolocation");
    const geo = mod?.Geolocation;
    if (!geo || typeof geo.getCurrentPosition !== "function") {
      return skWebGeoAdapter.getCurrentPosition(options, isAr);
    }

    try {
      if (typeof geo.requestPermissions === "function") {
        const perm = await geo.requestPermissions();
        if (perm?.location === "denied" && perm?.coarseLocation !== "granted") {
          throw skCreateGeoError("PERMISSION_DENIED", isAr);
        }
      }
      const pos = await geo.getCurrentPosition({
        enableHighAccuracy: options?.enableHighAccuracy ?? DEFAULT_SK_GEO_OPTIONS.enableHighAccuracy,
        timeout: options?.timeout ?? DEFAULT_SK_GEO_OPTIONS.timeout,
        maximumAge: options?.maximumAge ?? DEFAULT_SK_GEO_OPTIONS.maximumAge,
      });
      return {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 0,
        timestamp: Number.isFinite(pos.timestamp) ? pos.timestamp : Date.now(),
      };
    } catch (err) {
      if ((err as SkGeoError)?.code && (err as SkGeoError)?.message) {
        throw err;
      }
      throw mapCapacitorGeoError(err, isAr);
    }
  },

  async watchPosition(
    onSuccess: (location: SkLocationValue) => void,
    onError: (error: SkGeoError) => void,
    options?: SkGeoOptions,
    isAr = true
  ): Promise<string | number> {
    const mod = await importOptional<CapacitorGeolocationModule>("@capacitor/geolocation");
    const geo = mod?.Geolocation;
    if (!geo || typeof geo.watchPosition !== "function") {
      return skWebGeoAdapter.watchPosition(onSuccess, onError, options, isAr);
    }

    return geo.watchPosition(
      {
        enableHighAccuracy: options?.enableHighAccuracy ?? DEFAULT_SK_GEO_OPTIONS.enableHighAccuracy,
        timeout: options?.timeout ?? DEFAULT_SK_GEO_OPTIONS.timeout,
        maximumAge: options?.maximumAge ?? DEFAULT_SK_GEO_OPTIONS.maximumAge,
      },
      (pos, err) => {
        if (err) {
          onError(mapCapacitorGeoError(err, isAr));
          return;
        }
        if (pos) {
          onSuccess({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 0,
            timestamp: Number.isFinite(pos.timestamp) ? pos.timestamp : Date.now(),
          });
        }
      }
    );
  },

  async clearWatch(watchId: string | number): Promise<void> {
    if (typeof watchId === "number") {
      await skWebGeoAdapter.clearWatch(watchId);
      return;
    }
    const mod = await importOptional<CapacitorGeolocationModule>("@capacitor/geolocation");
    if (mod?.Geolocation && typeof mod.Geolocation.clearWatch === "function") {
      await mod.Geolocation.clearWatch({ id: watchId });
    }
  },
};
