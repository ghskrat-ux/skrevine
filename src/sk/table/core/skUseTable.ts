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
};

export function skUseTable<
  TQueryFnData extends BaseRecord = BaseRecord,
  TError extends HttpError = HttpError,
  TData extends BaseRecord = TQueryFnData,
>({
  resource,
  data,
  columns: rawColumns = [],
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
  initialSorters = [],
  enableServerFilters = true,
  columnFilters,
  filterSource = "auto",
  columnPriority = {},
  breakpoints = DEFAULT_SK_BREAKPOINTS,
  rowKey = (row) => (row.id as string | number) ?? JSON.stringify(row),
  exportFilename = "sk-table-export",
  maxExportRows = 5000,
  onExportFile,
  onShowRow,
  onEditRow,
  onDeleteRow,
  onBulkDelete,
  onCreateRecord,
  onSelectionChange,
  meta,
  pagination: paginationProp,
  sorters: sortersProp,
  queryOptions,
  ...tableProps
}: SkUseTableProps<TQueryFnData, TError, TData> = {}) {
  const isLocalMode = Boolean(data) || !resource;

  const normalizedColumns = useMemo<SkResponsiveColumn<TData>[]>(() => {
    return rawColumns.map((col) =>
      typeof col === "string"
        ? {
            key: col,
            header: col,
            priority: columnPriority[col],
          }
        : {
            ...col,
            priority: col.priority ?? columnPriority[col.key],
          }
    );
  }, [columnPriority, rawColumns]);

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
        requestedFeatures,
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
      requestedFeatures,
      resource,
    ]
  );

  const limits = activeDefinition?.limits ?? DEFAULT_SK_LIMITS;
  const maxPerPage = limits.maxPerPage ?? DEFAULT_SK_LIMITS.maxPerPage;
  const clampedInitialPageSize = Math.min(maxPerPage, initialPageSize);

  const table = useTable<TQueryFnData, TError, TData>({
    ...tableProps,
    resource: resource ?? "__sk_local__",
    syncWithLocation: tableProps.syncWithLocation ?? false,
    pagination: paginationProp ?? { currentPage: 1, pageSize: clampedInitialPageSize },
    sorters: sortersProp ?? (initialSorters.length > 0 ? { initial: initialSorters } : undefined),
    queryOptions: {
      ...queryOptions,
      enabled: !isLocalMode && Boolean(resource) && (queryOptions?.enabled ?? true),
    },
    meta: {
      ...meta,
      includeTotal,
      withFilters: enableServerFilters && resolved.features.filters.enabled,
      resourceDefinition: activeDefinition ?? undefined,
    },
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    setContainerWidth(el.getBoundingClientRect().width);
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
    breakpoints,
  });

  const [localSorters, setLocalSorters] = useState<CrudSort[]>(initialSorters);
  const sortingFeature = skUseSorting({
    enabled: resolved.features.sorting.enabled,
    sorters: isLocalMode ? localSorters : table.sorters,
    maxSort: limits.maxSort ?? DEFAULT_SK_LIMITS.maxSort,
    allowedFields: resolved.sortableFields,
    onChange: (next) => {
      if (isLocalMode) {
        setLocalSorters(next);
      } else {
        table.setSorters(next);
        table.setCurrentPage(1);
      }
    },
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
      table.setFilters(merged, "replace");
      table.setCurrentPage(1);
    }
  }, [
    isLocalMode,
    resolved.features.filters.enabled,
    resolved.features.search.enabled,
    searchFeature.state.debouncedQuery,
    skFilters.crudFilters,
    table.setCurrentPage,
    table.setFilters,
  ]);

  useEffect(() => {
    if (isLocalMode) return;
    if (table.tableQuery.error && skIsInvalidCursorError(table.tableQuery.error)) {
      table.setCurrentPage(1);
      void table.tableQuery.refetch();
    }
  }, [isLocalMode, table.setCurrentPage, table.tableQuery]);

  const localProcessed = useMemo(() => {
    if (!isLocalMode) return null;
    const deletedSet = new Set(deletedLocalKeys);
    const merged = [...createdLocalRows, ...(data ?? [])]
      .filter((row) => !deletedSet.has(String(rowKey(row))))
      .map((row) => {
        const patch = updatedLocalRows[String(rowKey(row))];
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
    rowKey,
    searchFeature.state.debouncedQuery,
    skFilters.crudFilters,
    sortingFeature.state.sorters,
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
    onPageChange: (next) => {
      if (isLocalMode) setLocalPage(next);
      else table.setCurrentPage(next);
    },
    onPageSizeChange: (next) => {
      if (isLocalMode) {
        setLocalPageSize(next);
        setLocalPage(1);
      } else {
        table.setPageSize(next);
        table.setCurrentPage(1);
      }
    },
  });

  const selectionFeature = skUseSelection<TData>({
    enabled: resolved.features.selection.enabled,
    mode: resolved.selectionMode,
    displayedRows,
    allRows: isLocalMode ? localProcessed?.allFilteredRows ?? [] : displayedRows,
    rowKey,
    onSelectionChange,
  });

  const densityFeature = skUseDensity({
    enabled: resolved.features.density.enabled,
    initialDensity,
  });

  const savedViewsFeature = skUseSavedViews({
    enabled: resolved.features.savedViews.enabled,
    allowedFields: resolved.readableFields,
    sensitiveFields: activeDefinition?.sensitiveFields ?? [],
    filterableFields: resolved.filterableFields,
    sortableFields: resolved.sortableFields,
  });

  const permissionSignature = useMemo(
    () =>
      JSON.stringify({
        perms: accessState.access?.permissions ?? [],
        deny: accessState.access?.deny ?? [],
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
    sensitiveFields: activeDefinition?.sensitiveFields ?? [],
  });

  const hydratedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!persistenceFeature.enabled || !persistenceFeature.state.storageKey) return;
    if (hydratedKeyRef.current === persistenceFeature.state.storageKey) return;
    let active = true;
    void persistenceFeature.actions.loadState().then((saved) => {
      if (!active) return;
      hydratedKeyRef.current = persistenceFeature.state.storageKey;
      if (!saved) return;
      if (saved.columnOrder && saved.columnOrder.length > 0) {
        const readableSet = new Set(resolved.readableFields);
        const valid = saved.columnOrder.filter((k) => readableSet.has(k));
        const missing = resolved.readableFields.filter((k) => !valid.includes(k));
        columnsFeature.actions.setColumnOrder([...valid, ...missing]);
      }
      if (saved.visibleColumns && saved.visibleColumns.length > 0) {
        const visSet = new Set(saved.visibleColumns);
        columnsFeature.actions.setHiddenByUser(
          resolved.readableFields.filter((k) => !visSet.has(k))
        );
      }
      if (saved.density) densityFeature.actions.setDensity(saved.density);
      if (saved.pageSize) paginationFeature.actions.setPageSize(saved.pageSize);
      if (saved.filters) skFilters.replaceAllValues(saved.filters);
      if (saved.savedViews) savedViewsFeature.actions.setViews(saved.savedViews);
      if (saved.activeViewId !== undefined) {
        savedViewsFeature.actions.setActiveViewId(saved.activeViewId);
      }
    });
    return () => {
      active = false;
    };
  }, [
    columnsFeature.actions,
    densityFeature.actions,
    paginationFeature.actions,
    persistenceFeature.actions,
    persistenceFeature.enabled,
    persistenceFeature.state.storageKey,
    resolved.readableFields,
    savedViewsFeature.actions,
    skFilters,
  ]);

  useEffect(() => {
    if (!persistenceFeature.enabled || !persistenceFeature.state.hydrated) return;
    void persistenceFeature.actions.saveState({
      visibleColumns: columnsFeature.state.orderedColumnKeys,
      columnOrder: columnsFeature.state.columnOrder,
      density: densityFeature.state.density,
      pageSize: paginationFeature.state.pageSize,
      filters: skFilters.values,
      sorters: sortingFeature.state.sorters,
      savedViews: savedViewsFeature.state.views,
      activeViewId: savedViewsFeature.state.activeViewId,
    });
  }, [
    columnsFeature.state.columnOrder,
    columnsFeature.state.orderedColumnKeys,
    densityFeature.state.density,
    paginationFeature.state.pageSize,
    persistenceFeature.actions,
    persistenceFeature.enabled,
    persistenceFeature.state.hydrated,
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

  const rowActionsFeature = skUseRowActions<TData>({
    enabled: resolved.features.rowActions.enabled,
    allowedActions: resolved.rowActions,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    rowKey,
    onShowRow,
    onEditRow,
    onDeleteRow,
    onLocalDelete: (idKey) => {
      setDeletedLocalKeys((prev) => (prev.includes(idKey) ? prev : [...prev, idKey]));
      selectionFeature.actions.setSelectedKeys((prev) => prev.filter((k) => k !== idKey));
    },
    onLocalUpdate: (idKey, values) => {
      setUpdatedLocalRows((prev) => ({
        ...prev,
        [idKey]: { ...(prev[idKey] ?? {}), ...values },
      }));
    },
  });

  const bulkFeature = skUseBulkActions<TData>({
    enabled: resolved.features.bulk.enabled,
    canDelete: resolved.rowActions.delete || isLocalMode,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    selectedRows: selectionFeature.state.selectedRows,
    selectedKeys: selectionFeature.state.selectedKeys,
    rowKey,
    onBulkDelete,
    onLocalBulkDelete: (ids) => {
      setDeletedLocalKeys((prev) => Array.from(new Set([...prev, ...ids])));
    },
    onKeepRejectedIds: (rejectedIds) => {
      selectionFeature.actions.setSelectedKeys(rejectedIds);
    },
  });

  const createFeature = skUseCreateRecord<TData>({
    enabled: resolved.features.create.enabled,
    resource: isLocalMode ? undefined : resource,
    resourceDefinition: activeDefinition,
    onCreateRecord,
    onLocalCreate: (values) => {
      const next = { id: `local-${Date.now()}`, ...values } as unknown as TData;
      setCreatedLocalRows((prev) => [next, ...prev]);
    },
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
