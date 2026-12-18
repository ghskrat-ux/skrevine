/** Independent columns feature hook managing order, visibility, and responsive breakpoints. */
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  SkColumnPriority,
  SkFeatureResult,
  SkResponsiveColumn,
  SkTableBreakpoint,
} from "../../core/types";

export const DEFAULT_SK_BREAKPOINTS: SkTableBreakpoint[] = [
  { minWidth: 940, maxColumns: 99 },
  { minWidth: 740, maxColumns: 5 },
  { minWidth: 600, maxColumns: 4 },
  { minWidth: 0, maxColumns: 3 },
];

export function computeResponsiveColumns(
  allColumns: string[],
  containerWidth: number,
  columnPriority: Record<string, SkColumnPriority> = {},
  breakpoints: SkTableBreakpoint[] = DEFAULT_SK_BREAKPOINTS
): { visibleColumns: string[]; hiddenColumns: string[] } {
  if (allColumns.length === 0) {
    return { visibleColumns: [], hiddenColumns: [] };
  }
  if (containerWidth <= 0) {
    return { visibleColumns: allColumns, hiddenColumns: [] };
  }

  const sortedBps = [...breakpoints].sort((a, b) => b.minWidth - a.minWidth);
  const matched = sortedBps.find((bp) => containerWidth >= bp.minWidth);
  const maxCols = matched ? matched.maxColumns : allColumns.length;

  if (maxCols >= allColumns.length) {
    return { visibleColumns: allColumns, hiddenColumns: [] };
  }

  const mustShow = new Set(allColumns.filter((col) => (columnPriority[col] ?? 3) === 1));
  const optionalCols = allColumns
    .filter((col) => !mustShow.has(col))
    .sort((a, b) => (columnPriority[a] ?? 3) - (columnPriority[b] ?? 3));

  const remainingSlots = Math.max(0, maxCols - mustShow.size);
  const selectedOptional = new Set(optionalCols.slice(0, remainingSlots));

  const visibleColumns: string[] = [];
  const hiddenColumns: string[] = [];

  for (const col of allColumns) {
    if (mustShow.has(col) || selectedOptional.has(col)) {
      visibleColumns.push(col);
    } else {
      hiddenColumns.push(col);
    }
  }

  return { visibleColumns, hiddenColumns };
}

export interface SkUseColumnsOptions<TData = Record<string, any>> {
  enabled?: boolean;
  columns: SkResponsiveColumn<TData>[];
  readableFields?: string[];
  sortableFields?: string[];
  containerWidth?: number;
  breakpoints?: SkTableBreakpoint[];
  onMutateConfig?: () => void;
}

export interface SkColumnsState<TData = Record<string, any>> {
  readableColumns: SkResponsiveColumn<TData>[];
  orderedColumns: SkResponsiveColumn<TData>[];
  orderedColumnKeys: string[];
  columnOrder: string[];
  hiddenByUser: string[];
  visibleColumns: string[];
  hiddenColumns: string[];
  isCompact: boolean;
}

export interface SkColumnsActions {
  toggleVisibility: (key: string) => void;
  moveColumn: (key: string, direction: "up" | "down") => void;
  resetColumns: () => void;
  setColumnOrder: React.Dispatch<React.SetStateAction<string[]>>;
  setHiddenByUser: React.Dispatch<React.SetStateAction<string[]>>;
}

export function skUseColumns<TData = Record<string, any>>({
  enabled = true,
  columns,
  readableFields,
  sortableFields,
  containerWidth = 0,
  breakpoints = DEFAULT_SK_BREAKPOINTS,
  onMutateConfig,
}: SkUseColumnsOptions<TData>): SkFeatureResult<SkColumnsState<TData>, SkColumnsActions> {
  const readableColumns = useMemo(() => {
    if (!readableFields) return columns;
    const allowed = new Set(readableFields);
    return columns.filter((c) => allowed.has(c.key));
  }, [columns, readableFields]);

  const defaultKeys = useMemo(() => readableColumns.map((c) => c.key), [readableColumns]);
  const [columnOrder, setColumnOrder] = useState<string[]>(defaultKeys);
  const [hiddenByUser, setHiddenByUser] = useState<string[]>([]);

  const defaultKeysSig = defaultKeys.join("\u0000");

  useEffect(() => {
    setColumnOrder((prev) => {
      const incomingSet = new Set(defaultKeys);
      const kept = prev.filter((k) => incomingSet.has(k));
      const added = defaultKeys.filter((k) => !kept.includes(k));
      const next = [...kept, ...added];
      if (next.length === prev.length && next.every((k, i) => k === prev[i])) {
        return prev;
      }
      return next;
    });
    setHiddenByUser((prev) => {
      const next = prev.filter((k) => defaultKeys.includes(k));
      if (next.length === prev.length && next.every((k, i) => k === prev[i])) {
        return prev;
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultKeysSig]);

  const orderedColumns = useMemo(() => {
    const colMap = new Map(readableColumns.map((c) => [c.key, c]));
    const hiddenSet = new Set(enabled ? hiddenByUser : []);
    const sortableSet = sortableFields ? new Set(sortableFields) : null;

    return columnOrder
      .map((key) => colMap.get(key))
      .filter((col): col is SkResponsiveColumn<TData> => Boolean(col && !hiddenSet.has(col.key)))
      .map((col) => ({
        ...col,
        sortable: sortableSet ? sortableSet.has(col.key) && col.sortable !== false : col.sortable !== false,
      }));
  }, [columnOrder, enabled, hiddenByUser, readableColumns, sortableFields]);

  const orderedColumnKeys = useMemo(() => orderedColumns.map((c) => c.key), [orderedColumns]);

  const priorityMap = useMemo(() => {
    const map: Record<string, SkColumnPriority> = {};
    orderedColumns.forEach((col) => {
      if (col.priority) map[col.key] = col.priority;
    });
    return map;
  }, [orderedColumns]);

  const { visibleColumns, hiddenColumns } = useMemo(
    () => computeResponsiveColumns(orderedColumnKeys, containerWidth, priorityMap, breakpoints),
    [breakpoints, containerWidth, orderedColumnKeys, priorityMap]
  );

  const isCompact = containerWidth > 0 && containerWidth < 600;

  const toggleVisibility = useCallback(
    (key: string) => {
      if (!enabled) return;
      setHiddenByUser((prev) => {
        const isHidden = prev.includes(key);
        if (isHidden) return prev.filter((k) => k !== key);
        if (orderedColumnKeys.length <= 1) return prev;
        return [...prev, key];
      });
      onMutateConfig?.();
    },
    [enabled, onMutateConfig, orderedColumnKeys.length]
  );

  const moveColumn = useCallback(
    (key: string, direction: "up" | "down") => {
      if (!enabled) return;
      setColumnOrder((prev) => {
        const idx = prev.indexOf(key);
        if (idx === -1) return prev;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= prev.length) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(idx, 1);
        copy.splice(targetIdx, 0, moved);
        return copy;
      });
      onMutateConfig?.();
    },
    [enabled, onMutateConfig]
  );

  const resetColumns = useCallback(() => {
    if (!enabled) return;
    setColumnOrder(defaultKeys);
    setHiddenByUser([]);
    onMutateConfig?.();
  }, [defaultKeys, enabled, onMutateConfig]);

  const state = useMemo<SkColumnsState<TData>>(
    () => ({
      readableColumns,
      orderedColumns,
      orderedColumnKeys,
      columnOrder,
      hiddenByUser,
      visibleColumns,
      hiddenColumns,
      isCompact,
    }),
    [
      columnOrder,
      hiddenByUser,
      hiddenColumns,
      isCompact,
      orderedColumnKeys,
      orderedColumns,
      readableColumns,
      visibleColumns,
    ]
  );

  const actions = useMemo<SkColumnsActions>(
    () => ({
      toggleVisibility,
      moveColumn,
      resetColumns,
      setColumnOrder,
      setHiddenByUser,
    }),
    [moveColumn, resetColumns, toggleVisibility]
  );

  return useMemo(
    () => ({
      enabled,
      state,
      actions,
    }),
    [actions, enabled, state]
  );
}
