/** Refine DataProvider implementing the v0.8.0 envelope, cursor pagination, and /batch contract. */
import type {
  BaseRecord,
  CreateManyParams,
  CreateParams,
  CrudFilter,
  CrudSort,
  CustomParams,
  DataProvider,
  DeleteManyParams,
  DeleteOneParams,
  GetListParams,
  GetListResponse,
  GetManyParams,
  GetOneParams,
  UpdateManyParams,
  UpdateParams,
} from "@refinedev/core";
import type {
  SkEnvelopeMeta,
  SkResourceDefinition,
} from "../core/types";
import { skBuildBatch, skRunBatch, type SkBatchRunOutcome } from "./skBatch";
import {
  skCreateContractHttpError,
  skIsForbiddenError,
  skIsInvalidCursorError,
  skUnwrapEnvelope,
} from "./skEnvelope";
import { skBuildQueryParams, skExtractQFromFilters } from "./skQueryBuilder";
import { skValidateQuery } from "./skQueryValidator";
import { DEFAULT_SK_LIMITS } from "./skResourceDefinition";

export interface SkDataProviderTrace {
  method: string;
  url: string;
  status: number;
}

export interface SkDataProviderOptions {
  apiUrl: string;
  getHeaders?: () => Record<string, string>;
  onUnauthorizedRefresh?: () => Promise<boolean>;
  onForbidden?: () => void | Promise<void>;
  onTrace?: (trace: SkDataProviderTrace) => void;
  getResourceDefinition?: (resource: string) => SkResourceDefinition | undefined;
}

export function skCreateQuerySignature(
  resource: string,
  filters?: CrudFilter[],
  sorters?: CrudSort[],
  perPage: number = DEFAULT_SK_LIMITS.defaultPerPage
): string {
  return JSON.stringify({
    resource,
    filters: filters ?? [],
    sorters: sorters ?? [],
    perPage,
  });
}

export function skCreateDataProvider({
  apiUrl,
  getHeaders,
  onUnauthorizedRefresh,
  onForbidden,
  onTrace,
  getResourceDefinition,
}: SkDataProviderOptions): DataProvider & {
  resetCursorCache: (resource?: string) => void;
  getCachedPages: (signature: string) => number[];
} {
  const baseUrl = apiUrl.replace(/\/+$/, "");
  const cursorMap = new Map<string, Map<number, string>>();

  const resetCursorCache = (resource?: string) => {
    if (!resource) {
      cursorMap.clear();
      return;
    }
    for (const key of Array.from(cursorMap.keys())) {
      if (key.includes(`"resource":"${resource}"`)) {
        cursorMap.delete(key);
      }
    }
  };

  const getCachedPages = (signature: string): number[] => {
    const pages = cursorMap.get(signature);
    return pages ? [1, ...Array.from(pages.keys())] : [1];
  };

  const fetchWithAuth = async (url: string, init: RequestInit = {}, canRetry401 = true): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(getHeaders?.() ?? {}),
      ...((init.headers as Record<string, string>) ?? {}),
    };
    const res = await fetch(url, { ...init, headers });
    onTrace?.({
      method: (init.method || "GET").toUpperCase(),
      url,
      status: res.status,
    });

    if (res.status === 401 && canRetry401 && onUnauthorizedRefresh) {
      const refreshed = await onUnauthorizedRefresh();
      if (refreshed) {
        return fetchWithAuth(url, init, false);
      }
    }

    if (res.status === 413) {
      throw skCreateContractHttpError(
        { code: "PAYLOAD_TOO_LARGE", message: "request too large" },
        413
      );
    }

    return res;
  };

  const requestEnvelope = async <T>(
    url: string,
    init: RequestInit = {}
  ): Promise<{ data: T; meta: SkEnvelopeMeta }> => {
    const res = await fetchWithAuth(url, init);
    const retryHeader = res.headers.get("Retry-After");
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    try {
      return skUnwrapEnvelope<T>(json, res.status, retryHeader);
    } catch (err) {
      if (skIsForbiddenError(err)) {
        void onForbidden?.();
      }
      throw err;
    }
  };

  return {
    getApiUrl: () => baseUrl,
    resetCursorCache,
    getCachedPages,

    getList: async <TData extends BaseRecord = BaseRecord>({
      resource,
      pagination,
      filters,
      sorters,
      meta,
    }: GetListParams): Promise<GetListResponse<TData>> => {
      const currentPage = pagination?.currentPage ?? 1;
      const perPage =
        pagination?.mode === "off"
          ? DEFAULT_SK_LIMITS.maxPerPage
          : pagination?.pageSize ?? DEFAULT_SK_LIMITS.defaultPerPage;

      const resourceDef =
        (meta?.resourceDefinition as SkResourceDefinition | undefined) ??
        getResourceDefinition?.(resource);

      const { q } = skExtractQFromFilters(filters);
      skValidateQuery({
        resourceDefinition: resourceDef,
        filters,
        sorters,
        q,
        perPage,
      });

      const signature = skCreateQuerySignature(resource, filters, sorters, perPage);
      let pageMap = cursorMap.get(signature);
      if (!pageMap) {
        pageMap = new Map<number, string>();
        cursorMap.set(signature, pageMap);
      }

      const explicitCursor = meta?.cursor as string | undefined;
      const after = explicitCursor ?? (currentPage > 1 ? pageMap.get(currentPage) ?? null : null);
      const includeTotal = Boolean(meta?.includeTotal);

      const params = skBuildQueryParams({
        filters,
        sorters,
        perPage,
        after,
        includeTotal,
      });

      const url = `${baseUrl}/${resource}?${params.toString()}`;
      try {
        const { data, meta: envMeta } = await requestEnvelope<TData[]>(url);
        const rows = Array.isArray(data) ? data : [];

        if (envMeta.next && !explicitCursor) {
          pageMap.set(currentPage + 1, envMeta.next);
        }

        const total = includeTotal && typeof envMeta.total === "number"
          ? envMeta.total
          : envMeta.next
          ? currentPage * perPage + 1
          : (currentPage - 1) * perPage + rows.length;

        return {
          data: rows,
          total,
          ...(envMeta as Record<string, unknown>),
          meta: {
            ...envMeta,
            next: envMeta.next ?? null,
            prev: envMeta.prev ?? null,
            hasNext: Boolean(envMeta.next),
            totalIncluded: includeTotal && typeof envMeta.total === "number",
            cachedPages: [1, ...Array.from(pageMap.keys())],
            querySignature: signature,
          },
        } as GetListResponse<TData> & { meta: Record<string, unknown> };
      } catch (err) {
        if (skIsInvalidCursorError(err)) {
          cursorMap.delete(signature);
        }
        throw err;
      }
    },

    getOne: async <TData extends BaseRecord = BaseRecord>({
      resource,
      id,
      meta,
    }: GetOneParams) => {
      const { data } = await requestEnvelope<TData>(`${baseUrl}/${resource}/${encodeURIComponent(String(id))}`, {
        headers: meta?.headers as Record<string, string> | undefined,
      });
      return { data };
    },

    getMany: async <TData extends BaseRecord = BaseRecord>({
      resource,
      ids,
    }: GetManyParams) => {
      if (!ids || ids.length === 0) {
        return { data: [] as TData[] };
      }
      const params = new URLSearchParams();
      params.set("per_page", String(Math.min(DEFAULT_SK_LIMITS.maxPerPage, Math.max(ids.length, 25))));
      params.set(`filter[id][in]`, ids.map(String).join(","));
      const { data } = await requestEnvelope<TData[]>(`${baseUrl}/${resource}?${params.toString()}`);
      return { data: Array.isArray(data) ? data : [] };
    },

    create: async <TData extends BaseRecord = BaseRecord, TVariables = {}>({
      resource,
      variables,
      meta,
    }: CreateParams<TVariables>) => {
      const resourceDef =
        (meta?.resourceDefinition as SkResourceDefinition | undefined) ??
        getResourceDefinition?.(resource);
      const chunks = skBuildBatch({
        resource,
        create: [variables as Record<string, unknown>],
        resourceDefinition: resourceDef,
      });
      const outcome = await skRunBatch<TData>({
        apiUrl: baseUrl,
        resource,
        chunks,
        atomic: Boolean(meta?.atomic),
        throwOnSingleReject: true,
        fetchFn: fetchWithAuth,
        onForbidden,
      });
      const first = outcome.applied[0] ?? outcome.ignored[0];
      return {
        data: (first?.data ?? (variables as unknown)) as TData,
        ignoredNotice: outcome.ignored[0]?.reason,
      } as { data: TData };
    },

    createMany: async <TData extends BaseRecord = BaseRecord, TVariables = {}>({
      resource,
      variables,
      meta,
    }: CreateManyParams<TVariables>) => {
      const resourceDef =
        (meta?.resourceDefinition as SkResourceDefinition | undefined) ??
        getResourceDefinition?.(resource);
      const chunks = skBuildBatch({
        resource,
        create: variables as Array<Record<string, unknown>>,
        resourceDefinition: resourceDef,
      });
      const outcome = await skRunBatch<TData>({
        apiUrl: baseUrl,
        resource,
        chunks,
        atomic: Boolean(meta?.atomic),
        throwOnSingleReject: false,
        fetchFn: fetchWithAuth,
        onForbidden,
      });
      return {
        data: outcome.applied.map((r) => r.data).filter(Boolean) as TData[],
        batchOutcome: outcome,
      } as { data: TData[] };
    },

    update: async <TData extends BaseRecord = BaseRecord, TVariables = {}>({
      resource,
      id,
      variables,
      meta,
    }: UpdateParams<TVariables>) => {
      const resourceDef =
        (meta?.resourceDefinition as SkResourceDefinition | undefined) ??
        getResourceDefinition?.(resource);
      const chunks = skBuildBatch({
        resource,
        update: [{ ...(variables as Record<string, unknown>), id }],
        resourceDefinition: resourceDef,
      });
      const outcome = await skRunBatch<TData>({
        apiUrl: baseUrl,
        resource,
        chunks,
        atomic: Boolean(meta?.atomic),
        throwOnSingleReject: true,
        fetchFn: fetchWithAuth,
        onForbidden,
      });
      const first = outcome.applied[0] ?? outcome.ignored[0];
      return {
        data: (first?.data ?? ({ id, ...(variables as object) } as unknown)) as TData,
        ignoredNotice: outcome.ignored[0]?.reason,
      } as { data: TData };
    },

    updateMany: async <TData extends BaseRecord = BaseRecord, TVariables = {}>({
      resource,
      ids,
      variables,
      meta,
    }: UpdateManyParams<TVariables>) => {
      const resourceDef =
        (meta?.resourceDefinition as SkResourceDefinition | undefined) ??
        getResourceDefinition?.(resource);
      const chunks = skBuildBatch({
        resource,
        update: ids.map((id) => ({ ...(variables as Record<string, unknown>), id })),
        resourceDefinition: resourceDef,
      });
      const outcome = await skRunBatch<TData>({
        apiUrl: baseUrl,
        resource,
        chunks,
        atomic: Boolean(meta?.atomic),
        throwOnSingleReject: false,
        fetchFn: fetchWithAuth,
        onForbidden,
      });
      return {
        data: outcome.applied.map((r) => r.data).filter(Boolean) as TData[],
        batchOutcome: outcome,
      } as { data: TData[] };
    },

    deleteOne: async <TData extends BaseRecord = BaseRecord, TVariables = {}>({
      resource,
      id,
      meta,
    }: DeleteOneParams<TVariables>) => {
      const chunks = skBuildBatch({
        resource,
        delete: [id],
      });
      const outcome = await skRunBatch<TData>({
        apiUrl: baseUrl,
        resource,
        chunks,
        atomic: Boolean(meta?.atomic),
        throwOnSingleReject: true,
        fetchFn: fetchWithAuth,
        onForbidden,
      });
      const first = outcome.applied[0] ?? outcome.ignored[0];
      return {
        data: (first?.data ?? ({ id } as unknown)) as TData,
        ignoredNotice: outcome.ignored[0]?.reason,
      } as { data: TData };
    },

    deleteMany: async <TData extends BaseRecord = BaseRecord, TVariables = {}>({
      resource,
      ids,
      meta,
    }: DeleteManyParams<TVariables>) => {
      const chunks = skBuildBatch({
        resource,
        delete: ids,
      });
      const outcome: SkBatchRunOutcome<TData> = await skRunBatch<TData>({
        apiUrl: baseUrl,
        resource,
        chunks,
        atomic: Boolean(meta?.atomic),
        throwOnSingleReject: false,
        fetchFn: fetchWithAuth,
        onForbidden,
      });
      return {
        data: outcome.applied.map((r) => (r.data ?? ({ id: r.id } as unknown)) as TData),
        batchOutcome: outcome,
      } as { data: TData[] };
    },

    custom: async <TData extends BaseRecord = BaseRecord, TQuery = unknown, TPayload = unknown>({
      url,
      method,
      payload,
      headers,
      query,
    }: CustomParams<TQuery, TPayload>) => {
      let targetUrl = url;
      if (query && typeof query === "object") {
        const sp = new URLSearchParams();
        for (const [k, v] of Object.entries(query as Record<string, unknown>)) {
          if (v !== undefined && v !== null) sp.set(k, String(v));
        }
        const qs = sp.toString();
        if (qs) targetUrl += (targetUrl.includes("?") ? "&" : "?") + qs;
      }
      const { data } = await requestEnvelope<TData>(targetUrl, {
        method: method.toUpperCase(),
        headers: {
          "Content-Type": "application/json",
          ...(headers ?? {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
      });
      return { data };
    },
  };
}
