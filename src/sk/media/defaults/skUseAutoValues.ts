/** Memoized hook resolving autoValue defaults for create forms and new rows without overwriting manual input. */
import { useCallback, useMemo, useRef, useState } from "react";
import type { SkEffectiveAccess } from "../../table/core/types";
import type { SkLocationValue } from "../geo/types";
import {
  skApplyAutoValuesToDraft,
  skResolveAutoValue,
  skResolveSyncAutoValue,
  type SkAutoValueConfig,
  type SkAutoValueSpec,
} from "./skAutoValues";

export interface SkUseAutoValuesOptions {
  /** Map of fieldName -> autoValue definition (from table_columns or form config). */
  specs: Record<string, SkAutoValueSpec | undefined>;
  access?: SkEffectiveAccess | null;
  isAr?: boolean;
  /** Optional server sequence fetcher. */
  fetchCounter?: (fieldName: string, config: SkAutoValueConfig) => Promise<string | number | null>;
  getLocation?: () => Promise<SkLocationValue | null>;
}

export function skUseAutoValues({
  specs,
  access,
  isAr = true,
  fetchCounter,
  getLocation,
}: SkUseAutoValuesOptions) {
  const [loading, setLoading] = useState(false);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const touchedRef = useRef<Set<string>>(new Set());

  const specsRef = useRef(specs);
  specsRef.current = specs;
  const accessRef = useRef(access);
  accessRef.current = access;
  const fetchCounterRef = useRef(fetchCounter);
  fetchCounterRef.current = fetchCounter;
  const getLocationRef = useRef(getLocation);
  getLocationRef.current = getLocation;

  const markTouched = useCallback((fieldName: string) => {
    touchedRef.current.add(fieldName);
  }, []);

  const resetTouched = useCallback(() => {
    touchedRef.current.clear();
  }, []);

  const resolveSync = useCallback(() => {
    const out: Record<string, unknown> = {};
    const now = new Date();
    for (const [key, spec] of Object.entries(specsRef.current)) {
      if (!spec) continue;
      const val = skResolveSyncAutoValue(spec, {
        access: accessRef.current,
        now,
        isAr,
      });
      if (val !== undefined) out[key] = val;
    }
    setValues((prev) => ({ ...prev, ...out }));
    return out;
  }, [isAr]);

  const resolveAll = useCallback(
    async (options?: { includeLocation?: boolean }): Promise<Record<string, unknown>> => {
      setLoading(true);
      const out: Record<string, unknown> = {};
      const now = new Date();
      try {
        const entries = Object.entries(specsRef.current).filter(
          (entry): entry is [string, SkAutoValueSpec] => Boolean(entry[1])
        );
        await Promise.all(
          entries.map(async ([key, spec]) => {
            const kind = typeof spec === "string" ? spec : spec.kind;
            if (kind === "currentLocation" && options?.includeLocation === false) {
              return;
            }
            const val = await skResolveAutoValue(key, spec, {
              access: accessRef.current,
              now,
              isAr,
              fetchCounter: fetchCounterRef.current,
              getLocation: getLocationRef.current,
            });
            if (val !== undefined && val !== null) {
              out[key] = val;
            }
          })
        );
        setValues(out);
        return out;
      } finally {
        setLoading(false);
      }
    },
    [isAr]
  );

  const applyToDraft = useCallback(
    (draft: Record<string, unknown>, overrideResolved?: Record<string, unknown>) =>
      skApplyAutoValuesToDraft(draft, overrideResolved ?? values, touchedRef.current),
    [values]
  );

  const state = useMemo(() => ({ loading, values }), [loading, values]);
  const actions = useMemo(
    () => ({ resolveSync, resolveAll, applyToDraft, markTouched, resetTouched }),
    [applyToDraft, markTouched, resetTouched, resolveAll, resolveSync]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}
