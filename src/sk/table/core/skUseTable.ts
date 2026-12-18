/** Composes Refine useTable, access/resource contracts, and independent sk feature hooks. */
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useTable,
  type BaseRecord,
  type CrudSort,
  type HttpError,
  type LogicalFilter,
  type useTableProps,
} from "@refinedev/core";
import { skResolveFeatures } from "../access/skResolveFeatures";
import { skUseAccess } from "../access/skUseAccess";
import { skGetRetryAfterSeconds, skIsInvalidCursorError } from "../contract/skEnvelope";
import { DEFAULT_SK_LIMITS, skUseResourceDefinition } from "../contract/skResourceDefinition";
import { skUseBulkActions } from "../features/bulk";
import { DEFAULT_SK_BREAKPOINTS, skUseColumns } from "../features/columns";
import { skUseCreateRecord } from "../features/create";
import { skUseDensity } from "../features/density";
import { skUseExport, type SkExportFilePayload } from "../features/export";
import { skFilterSchemaFromResourceDefinition, skUseFilters } from "../features/filters";
import { skUsePagination } from "../features/pagination";
import { skLocalStorageAdapter, skUsePersistence } from "../features/persistence";
import { skUseRowActions } from "../features/rowActions";
import { skUseSavedViews } from "../features/savedViews";
import { skUseSearch } from "../features/search";
import { skUseSelection } from "../features/selection";
import { skUseSorting } from "../features/sorting";
import { skUseImport } from "../import";
import { skUseBulkEdit } from "../bulkEdit";
import type {
  SkColumnFilterState,
  SkColumnPriority,
  SkDataTableFeatures,
  SkEffectiveAccess,
  SkFilterSourceMode,
  SkFiltersSchema,
  SkPermissionMap,
  SkResourceDefinition,
  SkResponsiveColumn,
  SkStorageAdapter,
  SkTableBreakpoint,
  SkTableDensity,
} from "./types";

const EMPTY_COLUMNS: Array<SkResponsiveColumn<any> | string> = [];
const EMPTY_SORTERS: CrudSort[] = [];
const EMPTY_PRIORITY: Record<string, SkColumnPriority> = {};
const EMPTY_STRINGS: string[] = [];
const EMPTY_LOCAL_ROWS: BaseRecord[] = [];
const DEFAULT_ROW_KEY = (row: Record<string, any>) =>
  (row.id as string | number) ?? JSON.stringify(row);

function matchesLogicalFilter<TData extends Record<string, any>>(
  row: TData,
  filter: LogicalFilter
): boolean {
  const rawVal = row[filter.field];
  const target = filter.value;
  const op = filter.operator;

  if (op === "between" && Array.isArray(target)) {
    const [minRaw, maxRaw] = target;
    if (rawVal === undefined || rawVal === null || rawVal === "") return false;
    const isNum = !Number.isNaN(Number(rawVal)) && (minRaw === "" || !Number.isNaN(Number(minRaw)));
    if (isNum) {
      const val = Number(rawVal);
      if (minRaw !== "" && minRaw !== undefined && val < Number(minRaw)) return false;
      if (maxRaw !== "" && maxRaw !== undefined && val > Number(maxRaw)) return false;
      return true;
    }
    const strVal = String(rawVal);
    if (minRaw !== "" && minRaw !== undefined && strVal < String(minRaw)) return false;
    if (maxRaw !== "" && maxRaw !== undefined && strVal > String(maxRaw)) return false;
    return true;
  }

  if (op === "in" && Array.isArray(target)) {
    return target.map(String).includes(String(rawVal));
  }

  const leftStr = rawVal === undefined || rawVal === null ? "" : String(rawVal).toLowerCase();
  const rightStr = target === undefined || target === null ? "" : String(target).toLowerCase();

  switch (op) {
    case "contains":
      return leftStr.includes(rightStr);
    case "eq":
      return leftStr === rightStr;
    case "ne":
      return leftStr !== rightStr;
    case "gt":
      return Number(rawVal) > Number(target);
    case "gte":
      return Number(rawVal) >= Number(target);
    case "lt":
      return Number(rawVal) < Number(target);
    case "lte":
      return Number(rawVal) <= Number(target);
    default:
      return true;
  }
}

function sortLocalRows<TData extends Record<string, any>>(
  rows: TData[],
  sorters: CrudSort[]
): TData[] {
  if (!sorters || sorters.length === 0) return rows;
  return [...rows].sort((a, b) => {
    for (const s of sorters) {
      const av = a[s.field];
      const bv = b[s.field];
      if (av === bv) continue;
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      const bothNumbers = typeof av === "number" && typeof bv === "number";
      const cmp = bothNumbers
        ? av - bv
        : String(av).localeCompare(String(bv), undefined, { numeric: true });
      if (cmp !== 0) return s.order === "asc" ? cmp : -cmp;
    }
    return 0;
  });
}

export type SkUseTableProps<
  TQueryFnData extends BaseRecord = BaseRecord,
  TError extends HttpError = HttpError,
  TData extends BaseRecord = TQueryFnData,
> = Omit<useTableProps<TQueryFnData, TError, TData>, "columns"> & {
  resource?: string;
  data?: TData[];
  columns?: Array<SkResponsiveColumn<TData> | string>;
  features?: SkDataTableFeatures;
  access?: SkEffectiveAccess | null;
  resourceDefinition?: SkResourceDefinition;
  permissionMap?: SkPermissionMap;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  includeTotal?: boolean;
  persistKey?: string;
  storageAdapter?: SkStorageAdapter;
  initialDensity?: SkTableDensity;
  initialPageSize?: number;
  initialSorters?: CrudSort[];
  enableServerFilters?: boolean;
  columnFilters?: SkFiltersSchema;
  filterSource?: SkFilterSourceMode;
  columnPriority?: Record<string, SkColumnPriority>;
  breakpoints?: SkTableBreakpoint[];
  rowKey?: (row: TData) => string | number;
  exportFilename?: string;
  maxExportRows?: number;
  onExportFile?: (payload: SkExportFilePayload) => void | Promise<void>;
  onShowRow?: (row: TData) => void;
  onEditRow?: (row: TData) => void;
  onDeleteRow?: (row: TData) => void | Promise<void>;
  onBulkDelete?: (rows: TData[]) => void | Promise<void>;
  onCreateRecord?: (values: Partial<TData>) => void | Promise<void>;
  onSelectionChange?: (selectedRows: TData[], selectedKeys: string[]) => void;
  isAr?: boolean;
};

export function skUseTable<
  TQueryFnData extends BaseRecord = BaseRecord,
  TError extends HttpError = HttpError,
  TData extends BaseRecord = TQueryFnData,
>({
  resource,
  data,
  columns: rawColumns = EMPTY_COLUMNS as Array<SkResponsiveColumn<TData> | string>,
  features: requestedFeatures,
  access: overrideAccess,
  resourceDefinition: inlineDefinition,
  permissionMap,
  apiUrl = "/api",
  getHeaders,
  includeTotal = false,
  persistKey,
  storageAdapter = skLocalStorageAdapter,
  initialDensity = "normal",
  initialPageSize = 5,
  initialSorters = EMPTY_SORTERS,
  enableServerFilters = true,
  columnFilters,
  filterSource = "auto",
  columnPriority = EMPTY_PRIORITY,
  breakpoints = DEFAULT_SK_BREAKPOINTS,
  rowKey = DEFAULT_ROW_KEY as (row: TData) => string | number,
  exportFilename = "sk-table-export",
  maxExportRows = 5000,
  onExportFile,
  onShowRow,
  onEditRow,
  onDeleteRow,
  onBulkDelete,
  onCreateRecord,
  onSelectionChange,
  isAr = true,
  meta,
  pagination: paginationProp,
  sorters: sortersProp,
  queryOptions,
  ...tableProps
}: SkUseTableProps<TQueryFnData, TError, TData> = {}) {
  const isLocalMode = Boolean(data) || !resource;

  const rowKeyRef = useRef(rowKey);
  rowKeyRef.current = rowKey;
  const stableRowKey = useCallback((row: TData) => rowKeyRef.current(row), []);

  const featuresKey = JSON.stringify(requestedFeatures ?? {});
  const stableRequestedFeatures = useMemo(
    () => requestedFeatures,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [featuresKey]
  );

  const breakpointsKey = JSON.stringify(breakpoints);
  const stableBreakpoints = useMemo(
    () => breakpoints,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [breakpointsKey]
  );

  const priorityKey = JSON.stringify(columnPriority);
  const stablePriority = useMemo(
    () => columnPriority,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [priorityKey]
  );

  const rawColumnsSig = JSON.stringify(
    rawColumns.map((col) =>
      typeof col === "string"
        ? col
        : [
            col.key,
            col.header,
            col.priority,
            col.align,
            col.sortable,
            col.searchable,
            col.filterable,
            col.sensitive,
            col.cellType,
            col.cellOptions,
          ]
    )
  );
  const rawColumnsRef = useRef(rawColumns);
  rawColumnsRef.current = rawColumns;

  const normalizedColumns = useMemo<SkResponsiveColumn<TData>[]>(() => {
    return rawColumnsRef.current.map((col) =>
      typeof col === "string"
        ? {
            key: col,
            header: col,
            priority: stablePriority[col],
          }
        : {
            ...col,
            priority: col.priority ?? stablePriority[col.key],
          }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawColumnsSig, stablePriority]);

  const accessState = skUseAccess({
    enabled: !isLocalMode || overrideAccess !== undefined,
    apiUrl,
    getHeaders,
    overrideAccess,
  });

  const defState = skUseResourceDefinition({
    resource: isLocalMode ? undefined : resource,
    inlineDefinition,
    apiUrl,
    getHeaders,
    cacheKey: accessState.access?.userId ?? "anon",
  });

  const activeDefinition = inlineDefinition ?? defState.definition ?? null;

  const resolved = useMemo(
    () =>
      skResolveFeatures({
        requestedFeatures: stableRequestedFeatures,
        resource,
        access: accessState.access,
        resourceDefinition: activeDefinition,
        columns: normalizedColumns,
        permissionMap,
        persistKey,
        isLocalMode,
      }),
    [
      accessState.access,
      activeDefinition,
      isLocalMode,
      normalizedColumns,
      permissionMap,
      persistKey,
      resource,
      stableRequestedFeatures,
    ]
  );

  const limits = activeDefinition?.limits ?? DEFAULT_SK_LIMITS;
  const maxPerPage = limits.maxPerPage ?? DEFAULT_SK_LIMITS.maxPerPage;
  const clampedInitialPageSize = Math.min(maxPerPage, initialPageSize);

  const effectiveQueryEnabled =
    !isLocalMode && Boolean(resource) && (queryOptions?.enabled ?? true);
  const stablePaginationProp = useMemo(
    () => paginationProp ?? { currentPage: 1, pageSize: clampedInitialPageSize },
    [clampedInitialPageSize, paginationProp]
  );
  const stableSortersProp = useMemo(
    () => sortersProp ?? (initialSorters.length > 0 ? { initial: initialSorters } : undefined),
    [initialSorters, sortersProp]
  );
  const stableQueryOptions = useMemo(
    () => ({
      ...queryOptions,
      enabled: effectiveQueryEnabled,
    }),
    [effectiveQueryEnabled, queryOptions]
  );
  const serverFiltersEnabled = enableServerFilters && resolved.features.filters.enabled;
  const stableMeta = useMemo(
    () => ({
      ...meta,
      includeTotal,
      withFilters: serverFiltersEnabled,
      resourceDefinition: activeDefinition ?? undefined,
    }),
    [activeDefinition, includeTotal, meta, serverFiltersEnabled]
  );

  const table = useTable<TQueryFnData, TError, TData>({
    ...tableProps,
    resource: resource ?? "__sk_local__",
    syncWithLocation: tableProps.syncWithLocation ?? false,
    pagination: stablePaginationProp,
    sorters: stableSortersProp,
    queryOptions: stableQueryOptions,
    meta: stableMeta,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const initialW = Math.round(el.getBoundingClientRect().width);
    setContainerWidth((prev) => (prev === initialW ? prev : initialW));
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const next = Math.round(entry.contentRect.width);
      setContainerWidth((prev) => (prev === next ? prev : next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const toggleRowExpanded = useCallback((key: string | number) => {
    const k = String(key);
    setExpandedRows((prev) => ({ ...prev, [k]: !prev[k] }));
  }, []);
  const clearExpandedRows = useCallback(() => setExpandedRows({}), []);

  const [deletedLocalKeys, setDeletedLocalKeys] = useState<string[]>([]);
  const [createdLocalRows, setCreatedLocalRows] = useState<TData[]>([]);
  const [updatedLocalRows, setUpdatedLocalRows] = useState<Record<string, Partial<TData>>>({});

  const columnsFeature = skUseColumns({
    enabled: resolved.features.columns.enabled,
    columns: normalizedColumns,
    readableFields: resolved.readableFields,
    sortableFields: resolved.sortableFields,
    containerWidth,
    breakpoints: stableBreakpoints,
  });

  const tableActionsRef = useRef({
    setFilters: table.setFilters,
    setSorters: table.setSorters,
    setCurrentPage: table.setCurrentPage,
    setPageSize: table.setPageSize,
    refetch: table.tableQuery.refetch,
  });
  tableActionsRef.current = {
    setFilters: table.setFilters,
    setSorters: table.setSorters,
    setCurrentPage: table.setCurrentPage,
    setPageSize: table.setPageSize,
    refetch: table.tableQuery.refetch,
  };

  const [localSorters, setLocalSorters] = useState<CrudSort[]>(initialSorters);
  const handleSortingChange = useCallback(
    (next: CrudSort[]) => {
      if (isLocalMode) {
        setLocalSorters(next);
      } else {
        tableActionsRef.current.setSorters(next);
        tableActionsRef.current.setCurrentPage(1);
      }
    },
    [isLocalMode]
  );

  const sortingFeature = skUseSorting({
    enabled: resolved.features.sorting.enabled,
    sorters: isLocalMode ? localSorters : table.sorters,
    maxSort: limits.maxSort ?? DEFAULT_SK_LIMITS.maxSort,
    allowedFields: resolved.sortableFields,
    onChange: handleSortingChange,
  });

  const derivedSchemaFromDef = useMemo(() => {
    if (!activeDefinition) return null;
    const full = skFilterSchemaFromResourceDefinition(activeDefinition);
    const allowedSet = new Set(resolved.filterableFields);
    const filtered: SkFiltersSchema = {};
    for (const [k, v] of Object.entries(full)) {
      if (allowedSet.has(k)) filtered[k] = v;
    }
    return filtered;
  }, [activeDefinition, resolved.filterableFields]);

  const rawServerFilters = (table.tableQuery.data as Record<string, unknown> | undefined)
    ?.filters as SkFiltersSchema | undefined;

  const allowedManualFilters = useMemo(() => {
    if (!columnFilters) return undefined;
    if (!activeDefinition) return columnFilters;
    const allowedSet = new Set(resolved.filterableFields);
    const filtered: SkFiltersSchema = {};
    for (const [k, v] of Object.entries(columnFilters)) {
      if (allowedSet.has(k)) filtered[k] = v;
    }
    return filtered;
  }, [activeDefinition, columnFilters, resolved.filterableFields]);

  const skFilters = skUseFilters({
    enabled: resolved.features.filters.enabled,
    columns: allowedManualFilters ?? derivedSchemaFromDef ?? undefined,
    serverFilters:
      enableServerFilters && resolved.features.filters.enabled
        ? rawServerFilters ?? derivedSchemaFromDef
        : null,
    source: isLocalMode ? "manual" : filterSource,
  });

  const searchFeature = skUseSearch({
    enabled: resolved.features.search.enabled,
    maxChars: limits.maxQChars ?? DEFAULT_SK_LIMITS.maxQChars,
  });

  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(clampedInitialPageSize);

  const lastMergedRef = useRef<string>("[]");
  useEffect(() => {
    if (isLocalMode) return;
    const merged: LogicalFilter[] = resolved.features.filters.enabled
      ? [...skFilters.crudFilters]
      : [];
    if (resolved.features.search.enabled && searchFeature.state.debouncedQuery) {
      merged.push({
        field: "q",
        operator: "contains",
        value: searchFeature.state.debouncedQuery,
      });
    }
    const serialized = JSON.stringify(merged);
    if (serialized !== lastMergedRef.current) {
      lastMergedRef.current = serialized;
      tableActionsRef.current.setFilters(merged, "replace");
      tableActionsRef.current.setCurrentPage(1);
    }
  }, [
    isLocalMode,
    resolved.features.filters.enabled,
    resolved.features.search.enabled,
    searchFeature.state.debouncedQuery,
    skFilters.crudFilters,
  ]);

  const invalidCursorHandledRef = useRef<unknown>(null);
  useEffect(() => {
    if (isLocalMode) return;
    const err = table.tableQuery.error;
    if (err && invalidCursorHandledRef.current !== err && skIsInvalidCursorError(err)) {
      invalidCursorHandledRef.current = err;
      tableActionsRef.current.setCurrentPage(1);
      void tableActionsRef.current.refetch();
    }
  }, [isLocalMode, table.tableQuery.error]);

  const localProcessed = useMemo(() => {
    if (!isLocalMode) return null;
    const deletedSet = new Set(deletedLocalKeys);
    const merged = [...createdLocalRows, ...(data ?? [])]
      .filter((row) => !deletedSet.has(String(stableRowKey(row))))
      .map((row) => {
        const patch = updatedLocalRows[String(stableRowKey(row))];
        return patch ? { ...row, ...patch } : row;
      });

    const searchLower = searchFeature.state.debouncedQuery.toLowerCase();
    const filtered = merged.filter((row) => {
      if (
        resolved.features.filters.enabled &&
        !skFilters.crudFilters.every((f) => matchesLogicalFilter(row, f))
      ) {
        return false;
      }
      if (resolved.features.search.enabled && searchLower) {
        const keys =
          resolved.searchableFields.length > 0 ? resolved.searchableFields : Object.keys(row);
        const matchesSearch = keys.some((k) =>
          String(row[k] ?? "").toLowerCase().includes(searchLower)
        );
        if (!matchesSearch) return false;
      }
      return true;
    });

    const sorted = resolved.features.sorting.enabled
      ? sortLocalRows(filtered, sortingFeature.state.sorters)
      : filtered;
    const total = sorted.length;
    const safePage = Math.min(localPage, Math.max(1, Math.ceil(total / Math.max(1, localPageSize))));
    const rows = resolved.features.pagination.enabled
      ? sorted.slice((safePage - 1) * localPageSize, safePage * localPageSize)
      : sorted;
    return { rows, allFilteredRows: sorted, total };
  }, [
    createdLocalRows,
    data,
    deletedLocalKeys,
    isLocalMode,
    localPage,
    localPageSize,
    resolved.features.filters.enabled,
    resolved.features.pagination.enabled,
    resolved.features.search.enabled,
    resolved.features.sorting.enabled,
    resolved.searchableFields,
    searchFeature.state.debouncedQuery,
    skFilters.crudFilters,
    sortingFeature.state.sorters,
    stableRowKey,
    updatedLocalRows,
  ]);

  const serverRawMeta = (table.tableQuery.data as unknown as { meta?: Record<string, unknown> })
    ?.meta;
  const serverHasNext = Boolean(serverRawMeta?.hasNext ?? serverRawMeta?.next);
  const serverTotalIncluded = isLocalMode
    ? true
    : Boolean(serverRawMeta?.totalIncluded ?? includeTotal);
  const serverCachedPages = (serverRawMeta?.cachedPages as number[] | undefined) ?? [1];

  const displayedRows = isLocalMode
    ? localProcessed?.rows ?? []
    : ((table.result.data ?? []) as TData[]);
  const totalCount = isLocalMode ? localProcessed?.total ?? 0 : table.result.total ?? 0;

  const handlePageChange = useCallback(
    (next: number) => {
      if (isLocalMode) setLocalPage(next);
      else tableActionsRef.current.setCurrentPage(next);
    },
    [isLocalMode]
  );

  const handlePageSizeChange = useCallback(
    (next: number) => {
      if (isLocalMode) {
        setLocalPageSize(next);
        setLocalPage(1);
      } else {
        tableActionsRef.current.setPageSize(next);
        tableActionsRef.current.setCurrentPage(1);
      }
    },
    [isLocalMode]
  );

  const paginationFeature = skUsePagination({
    enabled: resolved.features.pagination.enabled,
    initialPageSize: clampedInitialPageSize,
    currentPage: isLocalMode ? localPage : table.currentPage,
    pageSize: isLocalMode ? localPageSize : table.pageSize,
    total: totalCount,
    totalIncluded: serverTotalIncluded,
    hasNext: isLocalMode
      ? localPage * localPageSize < (localProcessed?.total ?? 0)
      : serverHasNext,
    cachedPages: isLocalMode
      ? Array.from(
          { length: Math.max(1, Math.ceil((localProcessed?.total ?? 0) / Math.max(1, localPageSize))) },
          (_, i) => i + 1
        )
      : serverCachedPages,
    maxPerPage,
    onPageChange: handlePageChange,
    onPageSizeChange: handlePageSizeChange,
  });

  const selectionFeature = skUseSelection<TData>({
    enabled: resolved.features.selection.enabled,
    mode: resolved.selectionMode,
    displayedRows,
    allRows: isLocalMode ? localProcessed?.allFilteredRows ?? [] : displayedRows,
    rowKey: stableRowKey,
    onSelectionChange,
  });

  const setSelectedKeysRef = useRef(selectionFeature.actions.setSelectedKeys);
  setSelectedKeysRef.current = selectionFeature.actions.setSelectedKeys;

  const densityFeature = skUseDensity({
    enabled: resolved.features.density.enabled,
    initialDensity,
  });

  const savedViewsFeature = skUseSavedViews({
    enabled: resolved.features.savedViews.enabled,
    allowedFields: resolved.readableFields,
    sensitiveFields: activeDefinition?.sensitiveFields ?? EMPTY_STRINGS,
    filterableFields: resolved.filterableFields,
    sortableFields: resolved.sortableFields,
  });

  const permissionSignature = useMemo(
    () =>
      JSON.stringify({
        perms: accessState.access?.permissions ?? EMPTY_STRINGS,
        deny: accessState.access?.deny ?? EMPTY_STRINGS,
      }),
    [accessState.access?.deny, accessState.access?.permissions]
  );

  const persistenceFeature = skUsePersistence({
    enabled: resolved.features.persistence.enabled,
    persistKey,
    userId: accessState.access?.userId,
    resource,
    permissionSignature,
    storageAdapter,
    allowedColumns: resolved.readableFields,
    filterableFields: resolved.filterableFields,
    sortableFields: resolved.sortableFields,
    sensitiveFields: activeDefinition?.sensitiveFields ?? EMPTY_STRINGS,
  });

  const hydrationDepsRef = useRef({
    loadState: persistenceFeature.actions.loadState,
    saveState: persistenceFeature.actions.saveState,
    setColumnOrder: columnsFeature.actions.setColumnOrder,
    setHiddenByUser: columnsFeature.actions.setHiddenByUser,
    setDensity: densityFeature.actions.setDensity,
    setPageSize: paginationFeature.actions.setPageSize,
    replaceAllValues: skFilters.replaceAllValues,
    setViews: savedViewsFeature.actions.setViews,
    setActiveViewId: savedViewsFeature.actions.setActiveViewId,
    readableFields: resolved.readableFields,
  });
  hydrationDepsRef.current = {
    loadState: persistenceFeature.actions.loadState,
    saveState: persistenceFeature.actions.saveState,
    setColumnOrder: columnsFeature.actions.setColumnOrder,
    setHiddenByUser: columnsFeature.actions.setHiddenByUser,
    setDensity: densityFeature.actions.setDensity,
    setPageSize: paginationFeature.actions.setPageSize,
    replaceAllValues: skFilters.replaceAllValues,
    setViews: savedViewsFeature.actions.setViews,
    setActiveViewId: savedViewsFeature.actions.setActiveViewId,
    readableFields: resolved.readableFields,
  };

  const hydratedKeyRef = useRef<string | null>(null);
  const lastSavedSigRef = useRef<string>("");

  useEffect(() => {
    const storageKey = persistenceFeature.state.storageKey;
    if (!persistenceFeature.enabled || !storageKey) return;
    if (hydratedKeyRef.current === storageKey) return;
    hydratedKeyRef.current = storageKey;

    let active = true;
    void hydrationDepsRef.current.loadState().then((saved) => {
      if (!active || !saved) return;
      const deps = hydrationDepsRef.current;
      if (saved.columnOrder && saved.columnOrder.length > 0) {
        const readableSet = new Set(deps.readableFields);
        const valid = saved.columnOrder.filter((k) => readableSet.has(k));
        const missing = deps.readableFields.filter((k) => !valid.includes(k));
        deps.setColumnOrder([...valid, ...missing]);
      }
      if (saved.visibleColumns && saved.visibleColumns.length > 0) {
        const visSet = new Set(saved.visibleColumns);
        deps.setHiddenByUser(deps.readableFields.filter((k) => !visSet.has(k)));
      }
      if (saved.density) deps.setDensity(saved.density);
      if (saved.pageSize) deps.setPageSize(saved.pageSize);
      if (saved.filters) deps.replaceAllValues(saved.filters);
      if (saved.savedViews) deps.setViews(saved.savedViews);
      if (saved.activeViewId !== undefined) {
        deps.setActiveViewId(saved.activeViewId);
      }
    });
    return () => {
      active = false;
    };
  }, [persistenceFeature.enabled, persistenceFeature.state.storageKey]);

  useEffect(() => {
    if (!persistenceFeature.enabled || !persistenceFeature.state.hydrated) return;
    const payload = {
      visibleColumns: columnsFeature.state.orderedColumnKeys,
      columnOrder: columnsFeature.state.columnOrder,
      density: densityFeature.state.density,
      pageSize: paginationFeature.state.pageSize,
      filters: skFilters.values,
      sorters: sortingFeature.state.sorters,
      savedViews: savedViewsFeature.state.views,
      activeViewId: savedViewsFeature.state.activeViewId,
    };
    const sig = `${persistenceFeature.state.storageKey ?? ""}:${JSON.stringify(payload)}`;
    if (sig === lastSavedSigRef.current) return;
    lastSavedSigRef.current = sig;
    void hydrationDepsRef.current.saveState(payload);
  }, [
    columnsFeature.state.columnOrder,
    columnsFeature.state.orderedColumnKeys,
    densityFeature.state.density,
    paginationFeature.state.pageSize,
    persistenceFeature.enabled,
    persistenceFeature.state.hydrated,
    persistenceFeature.state.storageKey,
    savedViewsFeature.state.activeViewId,
    savedViewsFeature.state.views,
    skFilters.values,
    sortingFeature.state.sorters,
  ]);

  const exportFilters = useMemo<LogicalFilter[]>(() => {
    const merged: LogicalFilter[] = [...skFilters.crudFilters];
    if (searchFeature.state.debouncedQuery) {
      merged.push({
        field: "q",
        operator: "contains",
        value: searchFeature.state.debouncedQuery,
      });
    }
    return merged;
  }, [searchFeature.state.debouncedQuery, skFilters.crudFilters]);

  const exportFeature = skUseExport<TData>({
    enabled: resolved.features.export.enabled,
    formats: resolved.allowedExportFormats,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    columns: columnsFeature.state.orderedColumns,
    localRows: localProcessed?.allFilteredRows ?? displayedRows,
    filters: exportFilters,
    sorters: sortingFeature.state.sorters,
    maxRows: maxExportRows,
    filenameBase: exportFilename,
    onExportFile,
  });

  const handleLocalDelete = useCallback((idKey: string) => {
    setDeletedLocalKeys((prev) => (prev.includes(idKey) ? prev : [...prev, idKey]));
    setSelectedKeysRef.current((prev) => prev.filter((k) => k !== idKey));
  }, []);

  const handleLocalUpdate = useCallback((idKey: string, values: Partial<TData>) => {
    setUpdatedLocalRows((prev) => ({
      ...prev,
      [idKey]: { ...(prev[idKey] ?? {}), ...values },
    }));
  }, []);

  const handleLocalBulkDelete = useCallback((ids: string[]) => {
    setDeletedLocalKeys((prev) => Array.from(new Set([...prev, ...ids])));
  }, []);

  const handleKeepRejectedIds = useCallback((rejectedIds: string[]) => {
    setSelectedKeysRef.current(rejectedIds);
  }, []);

  const handleLocalCreate = useCallback((values: Partial<TData>) => {
    const next = { id: `local-${Date.now()}`, ...values } as unknown as TData;
    setCreatedLocalRows((prev) => [next, ...prev]);
  }, []);

  const handleLocalImport = useCallback(
    (creates: Array<Record<string, unknown>>, updates: Array<{ id: string | number; patch: Record<string, unknown> }>) => {
      if (creates.length > 0) {
        const stamped = creates.map(
          (row, idx) => ({ id: `local-imp-${Date.now()}-${idx}`, ...row }) as unknown as TData
        );
        setCreatedLocalRows((prev) => [...stamped, ...prev]);
      }
      if (updates.length > 0) {
        setUpdatedLocalRows((prev) => {
          const next = { ...prev };
          for (const u of updates) {
            const k = String(u.id);
            next[k] = { ...(next[k] ?? {}), ...(u.patch as Partial<TData>) };
          }
          return next;
        });
      }
    },
    []
  );

  const handleLocalBulkUpdate = useCallback((ids: string[], patch: Record<string, unknown>) => {
    setUpdatedLocalRows((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        next[id] = { ...(next[id] ?? {}), ...(patch as Partial<TData>) };
      }
      return next;
    });
  }, []);

  const rowActionsFeature = skUseRowActions<TData>({
    enabled: resolved.features.rowActions.enabled,
    allowedActions: resolved.rowActions,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    rowKey: stableRowKey,
    onShowRow,
    onEditRow,
    onDeleteRow,
    onLocalDelete: handleLocalDelete,
    onLocalUpdate: handleLocalUpdate,
  });

  const bulkFeature = skUseBulkActions<TData>({
    enabled: resolved.features.bulk.enabled,
    canDelete: resolved.rowActions.delete || isLocalMode,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    selectedRows: selectionFeature.state.selectedRows,
    selectedKeys: selectionFeature.state.selectedKeys,
    rowKey: stableRowKey,
    onBulkDelete,
    onLocalBulkDelete: handleLocalBulkDelete,
    onKeepRejectedIds: handleKeepRejectedIds,
  });

  const createFeature = skUseCreateRecord<TData>({
    enabled: resolved.features.create.enabled,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    onCreateRecord,
    onLocalCreate: handleLocalCreate,
  });

  const importOpts = typeof stableRequestedFeatures?.import === "object" ? stableRequestedFeatures.import : undefined;
  const importFeature = skUseImport<TData>({
    enabled: resolved.features.import.enabled,
    canCreate: resolved.importAccess?.canCreate ?? false,
    canUpdate: resolved.importAccess?.canUpdate ?? false,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    columns: normalizedColumns,
    localRows: localProcessed?.allFilteredRows ?? (EMPTY_LOCAL_ROWS as TData[]),
    apiUrl,
    getHeaders,
    maxFileSizeBytes: importOpts?.maxFileSizeBytes,
    maxRows: importOpts?.maxRows,
    chunkSize: importOpts?.chunkSize,
    isAr,
    onLocalImport: handleLocalImport,
  });

  const bulkEditFeature = skUseBulkEdit<TData>({
    enabled: resolved.features.bulkEdit.enabled,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    columns: normalizedColumns,
    selectedKeys: selectionFeature.state.selectedKeys,
    apiUrl,
    getHeaders,
    isAr,
    onLocalBulkUpdate: handleLocalBulkUpdate,
    onKeepRejectedIds: handleKeepRejectedIds,
  });

  const listErrorRetryAfter = !isLocalMode
    ? skGetRetryAfterSeconds(table.tableQuery.error)
    : undefined;

  return {
    ...table,
    isLocalMode,
    accessState,
    resourceDefinitionState: defState,
    resourceDefinition: activeDefinition,
    resolvedFeatures: resolved,
    displayedRows,
    totalCount,
    listErrorRetryAfter,
    containerRef,
    containerWidth,
    expandedRows,
    toggleRowExpanded,
    setExpandedRows,
    clearExpandedRows,
    skFilters,
    sortingFeature,
    searchFeature,
    paginationFeature,
    selectionFeature,
    columnsFeature,
    densityFeature,
    savedViewsFeature,
    persistenceFeature,
    exportFeature,
    rowActionsFeature,
    bulkFeature,
    createFeature,
    importFeature,
    bulkEditFeature,
    // Backward-compatible shortcuts
    visibleColumns: columnsFeature.state.visibleColumns,
    hiddenColumns: columnsFeature.state.hiddenColumns,
    isCompact: columnsFeature.state.isCompact,
    searchQuery: searchFeature.state.query,
    debouncedSearchQuery: searchFeature.state.debouncedQuery,
    setSearchQuery: searchFeature.actions.setQuery,
    setCurrentPage: paginationFeature.actions.setCurrentPage,
    setPageSize: paginationFeature.actions.setPageSize,
    currentPage: paginationFeature.state.currentPage,
    pageSize: paginationFeature.state.pageSize,
    sorters: sortingFeature.state.sorters,
    setSorters: sortingFeature.actions.setSorters,
  };
}
