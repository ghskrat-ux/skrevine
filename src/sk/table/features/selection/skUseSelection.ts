/** Independent row selection hook supporting single and multiple selection modes. */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SkFeatureResult, SkSelectionMode } from "../../core/types";

export interface SkUseSelectionOptions<TData extends Record<string, any> = Record<string, any>> {
  enabled?: boolean;
  mode?: SkSelectionMode;
  displayedRows?: TData[];
  allRows?: TData[];
  rowKey?: (row: TData) => string | number;
  onSelectionChange?: (selectedRows: TData[], selectedKeys: string[]) => void;
}

export interface SkSelectionState<TData = Record<string, any>> {
  mode: SkSelectionMode;
  selectedKeys: string[];
  selectedRows: TData[];
  allDisplayedSelected: boolean;
}

export interface SkSelectionActions {
  toggleRow: (key: string | number) => void;
  toggleAll: (checked: boolean) => void;
  clearSelection: () => void;
  setSelectedKeys: React.Dispatch<React.SetStateAction<string[]>>;
}

export function skUseSelection<TData extends Record<string, any> = Record<string, any>>({
  enabled = true,
  mode = "none",
  displayedRows = [],
  allRows = [],
  rowKey = (row) => row.id,
  onSelectionChange,
}: SkUseSelectionOptions<TData> = {}): SkFeatureResult<
  SkSelectionState<TData>,
  SkSelectionActions
> {
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const effectiveEnabled = enabled && mode !== "none";

  const rowLookup = useMemo(() => {
    const map = new Map<string, TData>();
    if (!effectiveEnabled) return map;
    allRows.forEach((r) => map.set(String(rowKey(r)), r));
    displayedRows.forEach((r) => map.set(String(rowKey(r)), r));
    return map;
  }, [allRows, displayedRows, effectiveEnabled, rowKey]);

  const selectedRows = useMemo(() => {
    if (!effectiveEnabled) return [];
    return selectedKeys.map((k) => rowLookup.get(k)).filter((r): r is TData => Boolean(r));
  }, [effectiveEnabled, rowLookup, selectedKeys]);

  useEffect(() => {
    if (!effectiveEnabled) return;
    onSelectionChange?.(selectedRows, selectedKeys);
  }, [effectiveEnabled, onSelectionChange, selectedKeys, selectedRows]);

  const toggleRow = useCallback(
    (key: string | number) => {
      if (!effectiveEnabled) return;
      const k = String(key);
      if (mode === "single") {
        setSelectedKeys((prev) => (prev[0] === k ? [] : [k]));
        return;
      }
      setSelectedKeys((prev) =>
        prev.includes(k) ? prev.filter((item) => item !== k) : [...prev, k]
      );
    },
    [effectiveEnabled, mode]
  );

  const toggleAll = useCallback(
    (checked: boolean) => {
      if (!effectiveEnabled || mode !== "multiple") return;
      const pageKeys = displayedRows.map((r) => String(rowKey(r)));
      if (checked) {
        setSelectedKeys((prev) => Array.from(new Set([...prev, ...pageKeys])));
      } else {
        const pageSet = new Set(pageKeys);
        setSelectedKeys((prev) => prev.filter((k) => !pageSet.has(k)));
      }
    },
    [displayedRows, effectiveEnabled, mode, rowKey]
  );

  const clearSelection = useCallback(() => {
    if (!effectiveEnabled) return;
    setSelectedKeys([]);
  }, [effectiveEnabled]);

  const allDisplayedSelected =
    effectiveEnabled &&
    displayedRows.length > 0 &&
    displayedRows.every((r) => selectedKeys.includes(String(rowKey(r))));

  if (!effectiveEnabled) {
    return {
      enabled: false,
      state: {
        mode: "none",
        selectedKeys: [],
        selectedRows: [],
        allDisplayedSelected: false,
      },
      actions: {
        toggleRow: () => {},
        toggleAll: () => {},
        clearSelection: () => {},
        setSelectedKeys: () => {},
      },
    };
  }

  return {
    enabled: true,
    state: {
      mode,
      selectedKeys,
      selectedRows,
      allDisplayedSelected,
    },
    actions: {
      toggleRow,
      toggleAll,
      clearSelection,
      setSelectedKeys,
    },
  };
}
