/** Memoized hook wiring barcode scanning (single or continuous) to configurable scan targets. */
import { useCallback, useMemo, useRef, useState } from "react";
import { skUseBarcodeScanner } from "../hooks/skUseBarcodeScanner";
import { skResolveScanTarget } from "./resolveTarget";
import type { SkScanResolveResult, SkScanTargetConfig } from "./types";

export interface SkUseScanTargetOptions<TData = Record<string, unknown>> {
  target: SkScanTargetConfig<TData>;
  isAr?: boolean;
  onResult?: (result: SkScanResolveResult<TData>) => void;
}

export function skUseScanTarget<TData = Record<string, unknown>>({
  target,
  isAr = true,
  onResult,
}: SkUseScanTargetOptions<TData>) {
  const [isOpen, setIsOpen] = useState(false);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<SkScanResolveResult<TData> | null>(null);
  const [scannedCount, setScannedCount] = useState(0);

  const targetRef = useRef(target);
  targetRef.current = target;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const continuous = Boolean(target.continuous);
  const facing = target.facing ?? "environment";

  const handleScanned = useCallback(
    (rawCode: string): SkScanResolveResult<TData> => {
      const res = skResolveScanTarget(rawCode, targetRef.current, { isAr });
      if (res.sanitizedCode) {
        setLastCode(res.sanitizedCode);
        setScannedCount((c) => c + 1);
      }
      setLastResult(res);
      onResultRef.current?.(res);
      if (!targetRef.current.continuous) {
        setIsOpen(false);
      }
      return res;
    },
    [isAr]
  );

  const scanner = skUseBarcodeScanner({
    facing,
    formats: target.formats,
    continuous,
    isAr,
    onDetected: (code) => {
      handleScanned(code);
    },
  });

  const open = useCallback(() => {
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    void scanner.actions.stop();
  }, [scanner.actions]);

  const clearLastResult = useCallback(() => {
    setLastResult(null);
    setLastCode(null);
  }, []);

  const state = useMemo(
    () => ({
      isOpen,
      isScanning: scanner.state.isScanning,
      engine: scanner.state.engine,
      error: scanner.state.error,
      continuous,
      lastCode,
      lastResult,
      scannedCount,
    }),
    [continuous, isOpen, lastCode, lastResult, scannedCount, scanner.state.engine, scanner.state.error, scanner.state.isScanning]
  );

  const actions = useMemo(
    () => ({
      open,
      close,
      startLive: scanner.actions.startLive,
      scanFile: scanner.actions.scanFile,
      stop: scanner.actions.stop,
      clearError: scanner.actions.clearError,
      handleScanned,
      clearLastResult,
    }),
    [clearLastResult, close, handleScanned, open, scanner.actions]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}

export interface SkUseTableScanBindingOptions<TData = Record<string, unknown>> {
  searchValue?: string;
  onSetSearch?: (next: string) => void;
  getFilterValue?: (field: string) => string;
  onSetFilter?: (field: string, value: string, operator?: "eq" | "contains") => void;
  rows?: TData[];
  matchKey?: string;
  onOpenRow?: (row: TData, id: string | number) => void;
  onSelectRow?: (row: TData, id: string | number) => void;
  onAddRow?: (code: string, targetKey?: string) => void;
  onNoMatchAlert?: (code: string, message: string) => void;
  continuous?: boolean;
  formats?: string[];
}

/** Convenience hook producing scan target configs for table search, column filters, and row lookup. */
export function skUseTableScanBinding<TData = Record<string, unknown>>({
  searchValue = "",
  onSetSearch,
  getFilterValue,
  onSetFilter,
  rows,
  matchKey = "code",
  onOpenRow,
  onSelectRow,
  onAddRow,
  onNoMatchAlert,
  continuous = false,
  formats,
}: SkUseTableScanBindingOptions<TData>) {
  const searchRef = useRef(searchValue);
  searchRef.current = searchValue;
  const onSetSearchRef = useRef(onSetSearch);
  onSetSearchRef.current = onSetSearch;
  const getFilterValueRef = useRef(getFilterValue);
  getFilterValueRef.current = getFilterValue;
  const onSetFilterRef = useRef(onSetFilter);
  onSetFilterRef.current = onSetFilter;

  const searchTarget = useMemo<SkScanTargetConfig<TData>>(
    () => ({
      type: "search",
      continuous,
      formats,
      getCurrentValue: () => searchRef.current,
      onSetValue: (next) => onSetSearchRef.current?.(next),
    }),
    [continuous, formats]
  );

  const getColumnFilterTarget = useCallback(
    (field: string): SkScanTargetConfig<TData> => ({
      type: "columnFilter",
      targetKey: field,
      continuous,
      formats,
      getCurrentValue: () => getFilterValueRef.current?.(field) ?? "",
      onSetValue: (next) => onSetFilterRef.current?.(field, next, "contains"),
    }),
    [continuous, formats]
  );

  const lookupTarget = useMemo<SkScanTargetConfig<TData>>(
    () => ({
      type: "lookup",
      matchKey,
      rows,
      continuous,
      formats,
      onMatch: onOpenRow ? "openRow" : onSelectRow ? "select" : "none",
      onNoMatch: onAddRow ? "createRow" : "alert",
      onOpenRow,
      onSelectRow,
      onAddRow,
      onNoMatchAlert,
    }),
    [continuous, formats, matchKey, onAddRow, onNoMatchAlert, onOpenRow, onSelectRow, rows]
  );

  return useMemo(
    () => ({ searchTarget, getColumnFilterTarget, lookupTarget }),
    [getColumnFilterTarget, lookupTarget, searchTarget]
  );
}
