/** Independent saved views feature hook filtering out forbidden/sensitive fields. */
import { useCallback, useMemo, useState } from "react";
import type { CrudSort } from "@refinedev/core";
import type {
  SkColumnFilterState,
  SkFeatureResult,
  SkSavedView,
  SkTableDensity,
} from "../../core/types";

const EMPTY_STRINGS: string[] = [];

const DISABLED_STATE: SkSavedViewsState = { views: [], activeViewId: null };
const DISABLED_ACTIONS: SkSavedViewsActions = {
  saveView: () => {},
  applyView: () => {},
  deleteView: () => {},
  setActiveViewId: () => {},
  setViews: () => {},
};

export interface SkUseSavedViewsOptions {
  enabled?: boolean;
  allowedFields?: string[];
  sensitiveFields?: string[];
  filterableFields?: string[];
  sortableFields?: string[];
}

export interface SkSavedViewsState {
  views: SkSavedView[];
  activeViewId: string | null;
}

export interface SkSavedViewsActions {
  saveView: (
    name: string,
    snapshot: {
      visibleColumns: string[];
      columnOrder: string[];
      density: SkTableDensity;
      pageSize: number;
      filters: Record<string, SkColumnFilterState>;
      sorters?: CrudSort[];
    }
  ) => void;
  applyView: (
    view: SkSavedView,
    onApply: (sanitized: SkSavedView) => void
  ) => void;
  deleteView: (viewId: string) => void;
  setActiveViewId: React.Dispatch<React.SetStateAction<string | null>>;
  setViews: React.Dispatch<React.SetStateAction<SkSavedView[]>>;
}

export function skUseSavedViews({
  enabled = true,
  allowedFields,
  sensitiveFields = EMPTY_STRINGS,
  filterableFields,
  sortableFields,
}: SkUseSavedViewsOptions = {}): SkFeatureResult<SkSavedViewsState, SkSavedViewsActions> {
  const [views, setViews] = useState<SkSavedView[]>([]);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);

  const allowedKey = allowedFields ? allowedFields.join("|") : "";
  const sensitiveKey = sensitiveFields.join("|");
  const filterKey = filterableFields ? filterableFields.join("|") : "";
  const sortKey = sortableFields ? sortableFields.join("|") : "";

  const sanitizeView = useCallback(
    (view: SkSavedView): SkSavedView => {
      const allowedSet = allowedFields ? new Set(allowedFields) : null;
      const sensitiveSet = new Set(sensitiveFields);
      const filterSet = filterableFields ? new Set(filterableFields) : null;
      const sortSet = sortableFields ? new Set(sortableFields) : null;

      const cleanFilters: Record<string, SkColumnFilterState> = {};
      for (const [k, v] of Object.entries(view.filters ?? {})) {
        if (sensitiveSet.has(k)) continue;
        if (allowedSet && !allowedSet.has(k)) continue;
        if (filterSet && !filterSet.has(k)) continue;
        cleanFilters[k] = v;
      }

      return {
        ...view,
        visibleColumns: allowedSet
          ? view.visibleColumns?.filter((c) => allowedSet.has(c))
          : view.visibleColumns,
        columnOrder: allowedSet
          ? view.columnOrder?.filter((c) => allowedSet.has(c))
          : view.columnOrder,
        filters: cleanFilters,
        sorters: view.sorters?.filter(
          (s) => (!allowedSet || allowedSet.has(s.field)) && (!sortSet || sortSet.has(s.field))
        ),
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allowedKey, filterKey, sensitiveKey, sortKey]
  );

  const saveView = useCallback(
    (
      name: string,
      snapshot: {
        visibleColumns: string[];
        columnOrder: string[];
        density: SkTableDensity;
        pageSize: number;
        filters: Record<string, SkColumnFilterState>;
        sorters?: CrudSort[];
      }
    ) => {
      if (!enabled) return;
      const trimmed = name.trim();
      if (!trimmed) return;
      const view = sanitizeView({
        id: `view_${Date.now()}`,
        name: trimmed,
        ...snapshot,
      });
      setViews((prev) => [...prev, view]);
      setActiveViewId(view.id);
    },
    [enabled, sanitizeView]
  );

  const applyView = useCallback(
    (view: SkSavedView, onApply: (sanitized: SkSavedView) => void) => {
      if (!enabled) return;
      const clean = sanitizeView(view);
      setActiveViewId(clean.id);
      onApply(clean);
    },
    [enabled, sanitizeView]
  );

  const deleteView = useCallback(
    (viewId: string) => {
      if (!enabled) return;
      setViews((prev) => prev.filter((v) => v.id !== viewId));
      setActiveViewId((prev) => (prev === viewId ? null : prev));
    },
    [enabled]
  );

  const state = useMemo<SkSavedViewsState>(
    () => (enabled ? { views, activeViewId } : DISABLED_STATE),
    [activeViewId, enabled, views]
  );

  const actions = useMemo<SkSavedViewsActions>(
    () =>
      enabled
        ? { saveView, applyView, deleteView, setActiveViewId, setViews }
        : DISABLED_ACTIONS,
    [applyView, deleteView, enabled, saveView]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
