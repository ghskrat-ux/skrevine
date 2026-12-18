/** User-controlled typography scale hook synced with --sk-font-scale and localStorage. */
import { useCallback, useEffect, useMemo, useState } from "react";

export type SkFontScaleKey = "small" | "normal" | "large" | "xlarge";
export type SkFontScaleValue = 0.9 | 1 | 1.15 | 1.3;

export interface SkFontScaleOption {
  key: SkFontScaleKey;
  value: SkFontScaleValue;
}

export const SK_FONT_SCALE_STORAGE_KEY = "sk_font_scale";

export const SK_FONT_SCALE_OPTIONS: readonly SkFontScaleOption[] = [
  { key: "small", value: 0.9 },
  { key: "normal", value: 1 },
  { key: "large", value: 1.15 },
  { key: "xlarge", value: 1.3 },
];

const scaleListeners = new Set<(scale: SkFontScaleValue) => void>();

export function skParseFontScale(raw: unknown): SkFontScaleValue {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (num === 0.9 || num === 1 || num === 1.15 || num === 1.3) {
    return num;
  }
  return 1;
}

export function skReadStoredFontScale(): SkFontScaleValue {
  if (typeof window === "undefined") return 1;
  try {
    const raw = window.localStorage?.getItem(SK_FONT_SCALE_STORAGE_KEY);
    return raw ? skParseFontScale(raw) : 1;
  } catch {
    return 1;
  }
}

export function skApplyFontScale(scale: SkFontScaleValue): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!root || !root.style) return;
  if (typeof root.style.setProperty === "function") {
    root.style.setProperty("--sk-font-scale", String(scale));
  } else {
    (root.style as unknown as Record<string, string>)["--sk-font-scale"] = String(scale);
  }
}

export function skSubscribeFontScale(
  listener: (scale: SkFontScaleValue) => void
): () => void {
  scaleListeners.add(listener);
  return () => {
    scaleListeners.delete(listener);
  };
}

if (typeof document !== "undefined") {
  skApplyFontScale(skReadStoredFontScale());
}

export interface SkUseFontScaleState {
  scale: SkFontScaleValue;
  scaleKey: SkFontScaleKey;
  options: readonly SkFontScaleOption[];
}

export interface SkUseFontScaleActions {
  setScale: (next: SkFontScaleValue) => void;
  setScaleByKey: (key: SkFontScaleKey) => void;
  resetScale: () => void;
}

export interface SkUseFontScaleReturn {
  state: SkUseFontScaleState;
  actions: SkUseFontScaleActions;
}

export function skUseFontScale(): SkUseFontScaleReturn {
  const [scale, setScaleState] = useState<SkFontScaleValue>(() => skReadStoredFontScale());

  useEffect(() => {
    return skSubscribeFontScale((next) => {
      setScaleState((prev) => (prev === next ? prev : next));
    });
  }, []);

  const setScale = useCallback((next: SkFontScaleValue) => {
    const valid = skParseFontScale(next);
    skApplyFontScale(valid);
    if (typeof window !== "undefined") {
      try {
        window.localStorage?.setItem(SK_FONT_SCALE_STORAGE_KEY, String(valid));
      } catch {
        // Ignore storage write restriction.
      }
    }
    setScaleState((prev) => (prev === valid ? prev : valid));
    scaleListeners.forEach((fn) => fn(valid));
  }, []);

  const setScaleByKey = useCallback(
    (key: SkFontScaleKey) => {
      const found = SK_FONT_SCALE_OPTIONS.find((opt) => opt.key === key);
      if (found) setScale(found.value);
    },
    [setScale]
  );

  const resetScale = useCallback(() => {
    setScale(1);
  }, [setScale]);

  const scaleKey = useMemo<SkFontScaleKey>(() => {
    return SK_FONT_SCALE_OPTIONS.find((opt) => opt.value === scale)?.key ?? "normal";
  }, [scale]);

  const state = useMemo<SkUseFontScaleState>(
    () => ({
      scale,
      scaleKey,
      options: SK_FONT_SCALE_OPTIONS,
    }),
    [scale, scaleKey]
  );

  const actions = useMemo<SkUseFontScaleActions>(
    () => ({
      setScale,
      setScaleByKey,
      resetScale,
    }),
    [resetScale, setScale, setScaleByKey]
  );

  return useMemo(
    () => ({
      state,
      actions,
    }),
    [actions, state]
  );
}
