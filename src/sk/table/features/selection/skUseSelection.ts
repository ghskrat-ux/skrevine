/** Independent row selection hook supporting single and multiple selection modes. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SkFeatureResult, SkSelectionMode } from "../../core/types";

const EMPTY_ROWS: any[] = [];
const DISABLED_STATE: SkSelectionState<any> = {
  mode: "none",
  selectedKeys: [],
  selectedRows: [],
  allDisplayedSelected: false,
};
const DISABLED_ACTIONS: SkSelectionActions = {
  toggleRow: () => {},
  toggleAll: () => {},
  clearSelection: () => {},
  setSelectedKeys: () => {},
};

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
  displayedRows = EMPTY_ROWS as TData[],
  allRows = EMPTY_ROWS as TData[],
  rowKey = (row) => row.id,
  onSelectionChange,
}: SkUseSelectionOptions<TData> = {}): SkFeatureResult<
  SkSelectionState<TData>,
  SkSelectionActions
> {
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const rowKeyRef = useRef(rowKey);
  rowKeyRef.current = rowKey;
  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;

  const effectiveEnabled = enabled && mode !== "none";

  const rowLookup = useMemo(() => {
    const map = new Map<string, TData>();
    if (!effectiveEnabled) return map;
    allRows.forEach((r) => map.set(String(rowKeyRef.current(r)), r));
    displayedRows.forEach((r) => map.set(String(rowKeyRef.current(r)), r));
    return map;
  }, [allRows, displayedRows, effectiveEnabled]);

  const selectedRows = useMemo(() => {
    if (!effectiveEnabled) return [];
    return selectedKeys.map((k) => rowLookup.get(k)).filter((r): r is TData => Boolean(r));
  }, [effectiveEnabled, rowLookup, selectedKeys]);

  const lastSelectionSigRef = useRef<string>("");
  useEffect(() => {
    if (!effectiveEnabled) return;
    const sig = selectedKeys.join("|");
    if (sig === lastSelectionSigRef.current) return;
    lastSelectionSigRef.current = sig;
    onSelectionChangeRef.current?.(selectedRows, selectedKeys);
  }, [effectiveEnabled, selectedKeys, selectedRows]);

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
      const pageKeys = displayedRows.map((r) => String(rowKeyRef.current(r)));
      if (checked) {
        setSelectedKeys((prev) => Array.from(new Set([...prev, ...pageKeys])));
      } else {
        const pageSet = new Set(pageKeys);
        setSelectedKeys((prev) => prev.filter((k) => !pageSet.has(k)));
      }
    },
    [displayedRows, effectiveEnabled, mode]
  );

  const clearSelection = useCallback(() => {
    if (!effectiveEnabled) return;
    setSelectedKeys([]);
  }, [effectiveEnabled]);

  const allDisplayedSelected =
    effectiveEnabled &&
    displayedRows.length > 0 &&
    displayedRows.every((r) => selectedKeys.includes(String(rowKeyRef.current(r))));

  const state = useMemo<SkSelectionState<TData>>(
    () =>
      effectiveEnabled
        ? { mode, selectedKeys, selectedRows, allDisplayedSelected }
        : (DISABLED_STATE as SkSelectionState<TData>),
    [allDisplayedSelected, effectiveEnabled, mode, selectedKeys, selectedRows]
  );

  const actions = useMemo<SkSelectionActions>(
    () =>
      effectiveEnabled
        ? { toggleRow, toggleAll, clearSelection, setSelectedKeys }
        : DISABLED_ACTIONS,
    [clearSelection, effectiveEnabled, toggleAll, toggleRow]
  );

  return useMemo(
    () => ({ enabled: effectiveEnabled, state, actions }),
    [actions, effectiveEnabled, state]
  );
}
