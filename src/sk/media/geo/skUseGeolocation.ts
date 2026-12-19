/** Geolocation hook wrapping Web/Capacitor adapters with on-demand permission and cleanup. */
import { useCallback, useEffect, useRef, useState } from "react";
import { skGetGeoAdapter } from "./adapters";
import {
  DEFAULT_SK_GEO_OPTIONS,
  skCreateGeoError,
  type SkGeoAdapter,
  type SkGeoError,
  type SkGeoOptions,
  type SkLocationValue,
} from "./types";

export interface SkUseGeolocationOptions extends SkGeoOptions {
  enabled?: boolean;
  initialValue?: SkLocationValue | null;
  isAr?: boolean;
  adapter?: SkGeoAdapter;
  onLocation?: (location: SkLocationValue) => void;
  onError?: (error: SkGeoError | null) => void;
}

export interface SkUseGeolocationState {
  location: SkLocationValue | null;
  loading: boolean;
  watching: boolean;
  error: SkGeoError | null;
}

export interface SkUseGeolocationActions {
  locate: () => Promise<SkLocationValue | null>;
  startWatch: () => Promise<void>;
  stopWatch: () => Promise<void>;
  clear: () => void;
  setManual: (lat: number, lng: number, accuracy?: number) => SkLocationValue | null;
  clearError: () => void;
}

export interface SkUseGeolocationReturn {
  state: SkUseGeolocationState;
  actions: SkUseGeolocationActions;
  enabled: boolean;
}

export function skUseGeolocation({
  enabled = true,
  initialValue = null,
  enableHighAccuracy = DEFAULT_SK_GEO_OPTIONS.enableHighAccuracy,
  timeout = DEFAULT_SK_GEO_OPTIONS.timeout,
  maximumAge = DEFAULT_SK_GEO_OPTIONS.maximumAge,
  watch = DEFAULT_SK_GEO_OPTIONS.watch,
  isAr = true,
  adapter,
  onLocation,
  onError,
}: SkUseGeolocationOptions = {}): SkUseGeolocationReturn {
  const [location, setLocation] = useState<SkLocationValue | null>(initialValue);
  const [loading, setLoading] = useState(false);
  const [watching, setWatching] = useState(false);
  const [error, setError] = useState<SkGeoError | null>(null);

  const watchIdRef = useRef<string | number | null>(null);
  const activeAdapterRef = useRef<SkGeoAdapter | null>(null);
  const mountedRef = useRef(true);
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;
  const onLocationRef = useRef(onLocation);
  onLocationRef.current = onLocation;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const stopWatch = useCallback(async () => {
    const id = watchIdRef.current;
    watchIdRef.current = null;
    if (id !== null) {
      const target = activeAdapterRef.current ?? adapterRef.current;
      if (target) {
        try {
          await target.clearWatch(id);
        } catch {
          // Ignore teardown errors.
        }
      }
    }
    if (mountedRef.current) {
      setWatching(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const id = watchIdRef.current;
      watchIdRef.current = null;
      if (id !== null && activeAdapterRef.current) {
        void Promise.resolve(activeAdapterRef.current.clearWatch(id)).catch(() => {});
      }
    };
  }, []);

  const resolveAdapter = useCallback(async () => {
    if (adapterRef.current) return adapterRef.current;
    return skGetGeoAdapter();
  }, []);

  const startWatch = useCallback(async () => {
    if (!enabled) return;
    await stopWatch();
    setLoading(true);
    setError(null);
    onErrorRef.current?.(null);

    try {
      const geoAdapter = await resolveAdapter();
      activeAdapterRef.current = geoAdapter;
      const id = await geoAdapter.watchPosition(
        (pos) => {
          if (!mountedRef.current) return;
          setLocation(pos);
          setLoading(false);
          setError(null);
          onLocationRef.current?.(pos);
        },
        (err) => {
          if (!mountedRef.current) return;
          setLoading(false);
          setError(err);
          onErrorRef.current?.(err);
        },
        { enableHighAccuracy, timeout, maximumAge, watch: true },
        isAr
      );
      if (!mountedRef.current) {
        void Promise.resolve(geoAdapter.clearWatch(id)).catch(() => {});
        return;
      }
      watchIdRef.current = id;
      setWatching(true);
    } catch (err) {
      const geoErr: SkGeoError =
        (err as SkGeoError)?.code && (err as SkGeoError)?.message
          ? (err as SkGeoError)
          : skCreateGeoError("UNKNOWN", isAr, err);
      if (mountedRef.current) {
        setLoading(false);
        setWatching(false);
        setError(geoErr);
      }
      onErrorRef.current?.(geoErr);
    }
  }, [enableHighAccuracy, enabled, isAr, maximumAge, resolveAdapter, stopWatch, timeout]);

  const locate = useCallback(async (): Promise<SkLocationValue | null> => {
    if (!enabled) return null;
    if (watch) {
      await startWatch();
      return null;
    }

    setLoading(true);
    setError(null);
    onErrorRef.current?.(null);

    try {
      const geoAdapter = await resolveAdapter();
      activeAdapterRef.current = geoAdapter;
      const pos = await geoAdapter.getCurrentPosition(
        { enableHighAccuracy, timeout, maximumAge, watch: false },
        isAr
      );
      if (mountedRef.current) {
        setLocation(pos);
        setLoading(false);
        setError(null);
      }
      onLocationRef.current?.(pos);
      return pos;
    } catch (err) {
      const geoErr: SkGeoError =
        (err as SkGeoError)?.code && (err as SkGeoError)?.message
          ? (err as SkGeoError)
          : skCreateGeoError("UNKNOWN", isAr, err);
      if (mountedRef.current) {
        setLoading(false);
        setError(geoErr);
      }
      onErrorRef.current?.(geoErr);
      return null;
    }
  }, [enableHighAccuracy, enabled, isAr, maximumAge, resolveAdapter, startWatch, timeout, watch]);

  const clear = useCallback(() => {
    void stopWatch();
    setLocation(null);
    setError(null);
    onErrorRef.current?.(null);
  }, [stopWatch]);

  const setManual = useCallback(
    (lat: number, lng: number, accuracy = 0): SkLocationValue | null => {
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return null;
      }
      const next: SkLocationValue = {
        lat,
        lng,
        accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : 0,
        timestamp: Date.now(),
      };
      setLocation(next);
      setError(null);
      onErrorRef.current?.(null);
      onLocationRef.current?.(next);
      return next;
    },
    []
  );

  const clearError = useCallback(() => {
    setError(null);
    onErrorRef.current?.(null);
  }, []);

  return {
    state: { location, loading, watching, error },
    actions: { locate, startWatch, stopWatch, clear, setManual, clearError },
    enabled,
  };
}
