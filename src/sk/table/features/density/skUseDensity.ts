/** Independent table density hook. */
import { useCallback, useMemo, useState } from "react";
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

const DISABLED_ACTIONS: SkDensityActions = { setDensity: () => {} };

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

  const state = useMemo<SkDensityState>(
    () => ({ density: enabled ? density : initialDensity }),
    [density, enabled, initialDensity]
  );

  const actions = useMemo<SkDensityActions>(
    () => (enabled ? { setDensity } : DISABLED_ACTIONS),
    [enabled, setDensity]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
