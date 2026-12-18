/** Independent persistence hook scoped to userId + resource with sensitive-field scrubbing. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  SkColumnFilterState,
  SkFeatureResult,
  SkPersistedTableState,
  SkStorageAdapter,
} from "../../core/types";
import { skLocalStorageAdapter, skReadPersistedState, skWritePersistedState } from "./skStorage";

const EMPTY_STRING_LIST: string[] = [];

const DISABLED_PERSISTENCE_STATE: SkPersistenceState = {
  storageKey: null,
  hydrated: true,
};

const DISABLED_PERSISTENCE_ACTIONS: SkPersistenceActions = {
  loadState: async () => null,
  saveState: async () => {},
  clearState: async () => {},
};

export interface SkUsePersistenceOptions {
  enabled?: boolean;
  persistKey?: string;
  userId?: string | null;
  resource?: string;
  permissionSignature?: string;
  storageAdapter?: SkStorageAdapter;
  allowedColumns?: string[];
  filterableFields?: string[];
  sortableFields?: string[];
  sensitiveFields?: string[];
}

export interface SkPersistenceState {
  storageKey: string | null;
  hydrated: boolean;
}

export interface SkPersistenceActions {
  loadState: () => Promise<SkPersistedTableState | null>;
  saveState: (state: SkPersistedTableState) => Promise<void>;
  clearState: () => Promise<void>;
}

export function skUsePersistence({
  enabled = true,
  persistKey,
  userId,
  resource,
  permissionSignature = "",
  storageAdapter = skLocalStorageAdapter,
  allowedColumns,
  filterableFields,
  sortableFields,
  sensitiveFields = EMPTY_STRING_LIST,
}: SkUsePersistenceOptions = {}): SkFeatureResult<SkPersistenceState, SkPersistenceActions> {
  const effectiveEnabled = enabled && Boolean(persistKey);
  const storageKey = useMemo(() => {
    if (!effectiveEnabled || !persistKey) return null;
    return `${persistKey}::${userId ?? "anon"}::${resource ?? "local"}`;
  }, [effectiveEnabled, persistKey, resource, userId]);

  const [hydrated, setHydrated] = useState(!effectiveEnabled);
  const hydratedRef = useRef(hydrated);
  hydratedRef.current = hydrated;

  const prevUserRef = useRef<string | null | undefined>(userId);
  const prevPermRef = useRef<string>(permissionSignature);

  const allowedKey = allowedColumns ? allowedColumns.join("|") : "";
  const filterableKey = filterableFields ? filterableFields.join("|") : "";
  const sortableKey = sortableFields ? sortableFields.join("|") : "";
  const sensitiveKey = sensitiveFields.join("|");

  const sanitize = useCallback(
    (raw: SkPersistedTableState): SkPersistedTableState => {
      const colSet = allowedColumns ? new Set(allowedColumns) : null;
      const filterSet = filterableFields ? new Set(filterableFields) : null;
      const sortSet = sortableFields ? new Set(sortableFields) : null;
      const sensitiveSet = new Set(sensitiveFields);

      const cleanFilters: Record<string, SkColumnFilterState> = {};
      for (const [field, val] of Object.entries(raw.filters ?? {})) {
        if (sensitiveSet.has(field)) continue;
        if (colSet && !colSet.has(field)) continue;
        if (filterSet && !filterSet.has(field)) continue;
        cleanFilters[field] = val;
      }

      return {
        ...raw,
        visibleColumns: colSet
          ? raw.visibleColumns?.filter((c) => colSet.has(c))
          : raw.visibleColumns,
        columnOrder: colSet ? raw.columnOrder?.filter((c) => colSet.has(c)) : raw.columnOrder,
        filters: cleanFilters,
        sorters: raw.sorters?.filter(
          (s) => (!colSet || colSet.has(s.field)) && (!sortSet || sortSet.has(s.field))
        ),
        permissionSignature,
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allowedKey, filterableKey, permissionSignature, sensitiveKey, sortableKey]
  );

  const clearState = useCallback(async () => {
    if (!storageKey) return;
    try {
      await storageAdapter.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [storageAdapter, storageKey]);

  useEffect(() => {
    if (!effectiveEnabled) return;
    if (prevUserRef.current && !userId && storageKey) {
      void clearState();
    }
    prevUserRef.current = userId;
  }, [clearState, effectiveEnabled, storageKey, userId]);

  useEffect(() => {
    if (!effectiveEnabled || !storageKey) return;
    if (prevPermRef.current && prevPermRef.current !== permissionSignature) {
      void clearState();
    }
    prevPermRef.current = permissionSignature;
  }, [clearState, effectiveEnabled, permissionSignature, storageKey]);

  const loadState = useCallback(async (): Promise<SkPersistedTableState | null> => {
    if (!effectiveEnabled || !storageKey) {
      setHydrated((prev) => (prev ? prev : true));
      return null;
    }
    setHydrated((prev) => (prev ? false : prev));
    const saved = await skReadPersistedState(storageAdapter, storageKey);
    if (!saved) {
      setHydrated((prev) => (prev ? prev : true));
      return null;
    }
    if (
      saved.permissionSignature &&
      permissionSignature &&
      saved.permissionSignature !== permissionSignature
    ) {
      await clearState();
      setHydrated((prev) => (prev ? prev : true));
      return null;
    }
    const clean = sanitize(saved);
    setHydrated((prev) => (prev ? prev : true));
    return clean;
  }, [clearState, effectiveEnabled, permissionSignature, sanitize, storageAdapter, storageKey]);

  const saveState = useCallback(
    async (state: SkPersistedTableState): Promise<void> => {
      if (!effectiveEnabled || !storageKey || !hydratedRef.current) return;
      await skWritePersistedState(storageAdapter, storageKey, sanitize(state));
    },
    [effectiveEnabled, sanitize, storageAdapter, storageKey]
  );

  const activeState = useMemo<SkPersistenceState>(
    () => ({ storageKey, hydrated }),
    [hydrated, storageKey]
  );

  const activeActions = useMemo<SkPersistenceActions>(
    () => ({ loadState, saveState, clearState }),
    [clearState, loadState, saveState]
  );

  if (!effectiveEnabled) {
    return {
      enabled: false,
      state: DISABLED_PERSISTENCE_STATE,
      actions: DISABLED_PERSISTENCE_ACTIONS,
    };
  }

  return {
    enabled: true,
    state: activeState,
    actions: activeActions,
  };
}
