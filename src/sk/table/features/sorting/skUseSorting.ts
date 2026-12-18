/** Independent sorting feature hook supporting single and Shift multi-column sort. */
import { useCallback, useMemo, useState } from "react";
import type { CrudSort } from "@refinedev/core";
import type { SkFeatureResult } from "../../core/types";

const EMPTY_SORTERS: CrudSort[] = [];
const DISABLED_STATE: SkSortingState = { sorters: EMPTY_SORTERS };
const DISABLED_ACTIONS: SkSortingActions = {
  setSorters: () => {},
  toggleSort: () => {},
  clearSort: () => {},
};

export interface SkUseSortingOptions {
  enabled?: boolean;
  initialSorters?: CrudSort[];
  sorters?: CrudSort[];
  maxSort?: number;
  allowedFields?: string[];
  onChange?: (sorters: CrudSort[]) => void;
}

export interface SkSortingState {
  sorters: CrudSort[];
}

export interface SkSortingActions {
  setSorters: (next: CrudSort[]) => void;
  toggleSort: (field: string, shiftKey?: boolean) => void;
  clearSort: () => void;
}

export function skUseSorting({
  enabled = true,
  initialSorters = EMPTY_SORTERS,
  sorters: controlledSorters,
  maxSort = 3,
  allowedFields,
  onChange,
}: SkUseSortingOptions = {}): SkFeatureResult<SkSortingState, SkSortingActions> {
  const [internalSorters, setInternalSorters] = useState<CrudSort[]>(initialSorters);
  const sorters = controlledSorters ?? internalSorters;

  const commit = useCallback(
    (next: CrudSort[]) => {
      if (!enabled) return;
      const filtered = allowedFields
        ? next.filter((s) => allowedFields.includes(s.field)).slice(0, maxSort)
        : next.slice(0, maxSort);
      if (controlledSorters === undefined) {
        setInternalSorters(filtered);
      }
      onChange?.(filtered);
    },
    [allowedFields, controlledSorters, enabled, maxSort, onChange]
  );

  const toggleSort = useCallback(
    (field: string, shiftKey = false) => {
      if (!enabled) return;
      if (allowedFields && !allowedFields.includes(field)) return;

      if (!shiftKey) {
        const existing = sorters.find((s) => s.field === field);
        if (!existing) commit([{ field, order: "asc" }]);
        else if (existing.order === "asc") commit([{ field, order: "desc" }]);
        else commit([]);
        return;
      }

      const idx = sorters.findIndex((s) => s.field === field);
      if (idx === -1) {
        if (sorters.length >= maxSort) return;
        commit([...sorters, { field, order: "asc" }]);
      } else if (sorters[idx].order === "asc") {
        commit(sorters.map((s, i) => (i === idx ? { ...s, order: "desc" } : s)));
      } else {
        commit(sorters.filter((_, i) => i !== idx));
      }
    },
    [allowedFields, commit, enabled, maxSort, sorters]
  );

  const clearSort = useCallback(() => {
    commit([]);
  }, [commit]);

  const state = useMemo<SkSortingState>(
    () => (enabled ? { sorters } : DISABLED_STATE),
    [enabled, sorters]
  );

  const actions = useMemo<SkSortingActions>(
    () =>
      enabled
        ? { setSorters: commit, toggleSort, clearSort }
        : DISABLED_ACTIONS,
    [clearSort, commit, enabled, toggleSort]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
