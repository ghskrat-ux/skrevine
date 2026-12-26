/** Generic query state hook synced with URL query parameters, debounced search, and AbortController. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_URL } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";
import {
  TABLE_REGISTRY,
  UNIFIED_TABLE_NAME,
  resolveTableName,
  type QueryFilter,
  type TableDefinition,
  type UnifiedTableGroup,
} from "../../shared/tableRegistry";

export interface UseTableQueryOptions {
  initialPageSize?: number;
  debounceMs?: number;
  syncUrl?: boolean;
  /** Increment to force a refetch (e.g. after role change or mutation). */
  refreshKey?: number;
}

export interface UseTableQueryResult<T = Record<string, any>> {
  tableName: string;
  tableDef?: TableDefinition;
  isUnified: boolean;
  rows: T[];
  groups: UnifiedTableGroup[];
  total: number;
  loading: boolean;
  error: string | null;
  q: string;
  setQ: (val: string) => void;
  filters: QueryFilter[];
  setFilters: (next: QueryFilter[]) => void;
  removeFilter: (index: number) => void;
  clearFilters: () => void;
  clearAll: () => void;
  sort: string;
  setSort: (next: string) => void;
  toggleSort: (columnKey: string) => void;
  page: number;
  setPage: (next: number) => void;
  pageSize: number;
  setPageSize: (next: number) => void;
  refresh: () => void;
}

function readUrlState(prefix: string, defaultPageSize: number) {
  if (typeof window === "undefined" || !window.location?.search) {
    return { q: "", filters: [] as QueryFilter[], sort: "", page: 1, pageSize: defaultPageSize };
  }
  const sp = new URLSearchParams(window.location.search);
  const q = sp.get(`${prefix}q`) ?? "";
  const sort = sp.get(`${prefix}sort`) ?? "";
  const pageRaw = Number(sp.get(`${prefix}page`));
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const psRaw = Number(sp.get(`${prefix}pageSize`));
  const pageSize = Number.isInteger(psRaw) && psRaw >= 1 && psRaw <= 200 ? psRaw : defaultPageSize;
  let filters: QueryFilter[] = [];
  const rawFilters = sp.get(`${prefix}filters`);
  if (rawFilters) {
    try {
      const parsed = JSON.parse(rawFilters);
      if (Array.isArray(parsed)) filters = parsed as QueryFilter[];
    } catch {
      filters = [];
    }
  }
  return { q, filters, sort, page, pageSize };
}

function writeUrlState(
  prefix: string,
  state: { q: string; filters: QueryFilter[]; sort: string; page: number; pageSize: number },
  defaultPageSize: number,
) {
  if (typeof window === "undefined" || !window.history?.replaceState || !window.location) return;
  try {
    const sp = new URLSearchParams(window.location.search);
    const setOrDel = (k: string, v: string | null) => {
      if (v) sp.set(k, v);
      else sp.delete(k);
    };
    setOrDel(`${prefix}q`, state.q.trim() || null);
    setOrDel(`${prefix}filters`, state.filters.length > 0 ? JSON.stringify(state.filters) : null);
    setOrDel(`${prefix}sort`, state.sort || null);
    setOrDel(`${prefix}page`, state.page > 1 ? String(state.page) : null);
    setOrDel(`${prefix}pageSize`, state.pageSize !== defaultPageSize ? String(state.pageSize) : null);
    const qs = sp.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash ?? ""}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  } catch {
    // Ignore history API errors inside restricted environments
  }
}

export function useTableQuery<T = Record<string, any>>(
  rawTableName: string,
  options: UseTableQueryOptions = {},
): UseTableQueryResult<T> {
  const { initialPageSize = 25, debounceMs = 250, syncUrl = true, refreshKey = 0 } = options;
  const tableName = resolveTableName(rawTableName);
  const isUnified = tableName === UNIFIED_TABLE_NAME;
  const tableDef = isUnified ? undefined : TABLE_REGISTRY[tableName];
  const urlPrefix = `${tableName}_`;

  const [q, setQState] = useState(() => (syncUrl ? readUrlState(urlPrefix, initialPageSize).q : ""));
  const [debouncedQ, setDebouncedQ] = useState(q);
  const [filters, setFiltersState] = useState<QueryFilter[]>(() =>
    syncUrl ? readUrlState(urlPrefix, initialPageSize).filters : [],
  );
  const [sort, setSortState] = useState(() => (syncUrl ? readUrlState(urlPrefix, initialPageSize).sort : ""));
  const [page, setPageState] = useState(() => (syncUrl ? readUrlState(urlPrefix, initialPageSize).page : 1));
  const [pageSize, setPageSizeState] = useState(() =>
    syncUrl ? readUrlState(urlPrefix, initialPageSize).pageSize : initialPageSize,
  );
  const [rows, setRows] = useState<T[]>([]);
  const [groups, setGroups] = useState<UnifiedTableGroup[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const prevTableRef = useRef(tableName);
  useEffect(() => {
    if (prevTableRef.current !== tableName) {
      prevTableRef.current = tableName;
      const next = syncUrl
        ? readUrlState(`${tableName}_`, initialPageSize)
        : { q: "", filters: [], sort: "", page: 1, pageSize: initialPageSize };
      setQState(next.q);
      setDebouncedQ(next.q);
      setFiltersState(next.filters);
      setSortState(next.sort);
      setPageState(next.page);
      setPageSizeState(next.pageSize);
      setError(null);
    }
  }, [tableName, syncUrl, initialPageSize]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(q);
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [q, debounceMs]);

  useEffect(() => {
    if (!syncUrl) return;
    writeUrlState(urlPrefix, { q: debouncedQ, filters, sort, page, pageSize }, initialPageSize);
  }, [syncUrl, urlPrefix, debouncedQ, filters, sort, page, pageSize, initialPageSize]);

  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
        if (filters.length > 0) sp.set("filters", JSON.stringify(filters));
        if (sort.trim()) sp.set("sort", sort.trim());
        sp.set("page", String(page));
        sp.set("pageSize", String(pageSize));

        const res = await fetch(`${API_URL}/query/${encodeURIComponent(tableName)}?${sp.toString()}`, {
          headers: getAuthHeaders(),
          signal: controller.signal,
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.ok === false) {
          throw new Error(json?.error?.message || `Request failed (${res.status})`);
        }
        const data = json?.data ?? {};
        if (isUnified) {
          setGroups(Array.isArray(data.groups) ? data.groups : []);
          setRows([]);
          setTotal(Number(data.total ?? 0));
        } else {
          setRows(Array.isArray(data.rows) ? data.rows : []);
          setGroups([]);
          setTotal(Number(data.total ?? 0));
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Query failed");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    void run();
    return () => controller.abort();
  }, [tableName, isUnified, debouncedQ, filters, sort, page, pageSize, reloadTick, refreshKey]);

  const setQ = useCallback((val: string) => {
    setQState(val);
    setPageState(1);
  }, []);

  const setFilters = useCallback((next: QueryFilter[]) => {
    setFiltersState(next);
    setPageState(1);
  }, []);

  const removeFilter = useCallback((index: number) => {
    setFiltersState((prev) => prev.filter((_, i) => i !== index));
    setPageState(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFiltersState([]);
    setPageState(1);
  }, []);

  const clearAll = useCallback(() => {
    setQState("");
    setDebouncedQ("");
    setFiltersState([]);
    setSortState("");
    setPageState(1);
  }, []);

  const setSort = useCallback((next: string) => {
    setSortState(next);
    setPageState(1);
  }, []);

  const toggleSort = useCallback((columnKey: string) => {
    setSortState((prev) => {
      if (prev === columnKey) return `-${columnKey}`;
      if (prev === `-${columnKey}`) return "";
      return columnKey;
    });
    setPageState(1);
  }, []);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, next));
  }, []);

  const setPageSize = useCallback((next: number) => {
    setPageSizeState(Math.max(1, Math.min(200, next)));
    setPageState(1);
  }, []);

  const refresh = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  return useMemo(
    () => ({
      tableName,
      tableDef,
      isUnified,
      rows,
      groups,
      total,
      loading,
      error,
      q,
      setQ,
      filters,
      setFilters,
      removeFilter,
      clearFilters,
      clearAll,
      sort,
      setSort,
      toggleSort,
      page,
      setPage,
      pageSize,
      setPageSize,
      refresh,
    }),
    [
      tableName,
      tableDef,
      isUnified,
      rows,
      groups,
      total,
      loading,
      error,
      q,
      setQ,
      filters,
      setFilters,
      removeFilter,
      clearFilters,
      clearAll,
      sort,
      setSort,
      toggleSort,
      page,
      setPage,
      pageSize,
      setPageSize,
      refresh,
    ],
  );
}
