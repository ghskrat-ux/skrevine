/** Independent table density hook. */
import { useCallback, useState } from "react";
import type { SkFeatureResult, SkTableDensity } from "../../core/types";

export interface SkUseDensityOptions {
  enabled?: boolean;
  initialDensity?: SkTableDensity;
  onChange?: (density: SkTableDensity) => void;
}

export interface SkDensityState {
  density: SkTableDensity;
}

export interface SkDensityActions {
  setDensity: (next: SkTableDensity) => void;
}

export function skUseDensity({
  enabled = true,
  initialDensity = "normal",
  onChange,
}: SkUseDensityOptions = {}): SkFeatureResult<SkDensityState, SkDensityActions> {
  const [density, setDensityRaw] = useState<SkTableDensity>(initialDensity);

  const setDensity = useCallback(
    (next: SkTableDensity) => {
      if (!enabled) return;
      setDensityRaw(next);
      onChange?.(next);
    },
    [enabled, onChange]
  );

  if (!enabled) {
    return {
      enabled: false,
      state: { density: initialDensity },
      actions: { setDensity: () => {} },
    };
  }

  return {
    enabled: true,
    state: { density },
    actions: { setDensity },
  };
}
