/** Applies reviewed AI rows via existing chunked POST /batch pipeline (UUIDv7 + OpResult). */
import { skBuildBatch, skRunBatch } from "../table/contract/skBatch";
import type { SkResourceDefinition } from "../table/core/types";
import type {
  SkAiApplyResult,
  SkAiApplyRowOutcome,
  SkAiReviewRow,
} from "./types";

export interface SkApplyAiResultInput<TData = Record<string, unknown>> {
  resource?: string;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  rows: SkAiReviewRow<TData>[];
  excludedColumns?: string[];
  resourceDefinition?: SkResourceDefinition | null;
  maxOpsPerBatch?: number;
  fetchFn?: (url: string, init: RequestInit) => Promise<Response>;
  onLocalApply?: (ops: {
    create: Record<string, unknown>[];
    update: Array<{ id: string | number } & Record<string, unknown>>;
  }) => Promise<SkAiApplyResult | void> | SkAiApplyResult | void;
}

export async function skApplyAiResult<TData = Record<string, unknown>>({
  resource,
  apiUrl = "/api",
  getHeaders,
  rows,
  excludedColumns = [],
  resourceDefinition,
  maxOpsPerBatch,
  fetchFn,
  onLocalApply,
}: SkApplyAiResultInput<TData>): Promise<SkAiApplyResult> {
  const excludedColSet = new Set(excludedColumns);
  const createPayloads: Record<string, unknown>[] = [];
  const updatePayloads: Array<{ id: string | number } & Record<string, unknown>> = [];

  for (const row of rows) {
    if (row.excluded || row.status === "error" || row.status === "unchanged") {
      continue;
    }

    if (row.status === "new") {
      const payload: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row.proposed)) {
        if (k === "id" || excludedColSet.has(k) || v === undefined) continue;
        payload[k] = v;
      }
      if (Object.keys(payload).length > 0) {
        createPayloads.push(payload);
      }
    } else if (row.status === "update" && row.id !== undefined) {
      const patch: Record<string, unknown> = { id: row.id };
      for (const field of row.changedFields) {
        if (field === "id" || excludedColSet.has(field)) continue;
        if (row.proposed[field] !== undefined) {
          patch[field] = row.proposed[field];
        }
      }
      if (Object.keys(patch).length > 1) {
        updatePayloads.push(patch as { id: string | number } & Record<string, unknown>);
      }
    }
  }

  if (createPayloads.length === 0 && updatePayloads.length === 0) {
    return { applied: [], ignored: [], rejected: [] };
  }

  if (!resource || onLocalApply) {
    const customOutcome = await onLocalApply?.({
      create: createPayloads,
      update: updatePayloads,
    });
    if (customOutcome) return customOutcome;
    const applied: SkAiApplyRowOutcome[] = [
      ...createPayloads.map((rec, i) => ({
        key: `create-${i}`,
        id: rec.id as string | number | undefined,
        operation: "create" as const,
        status: "applied" as const,
      })),
      ...updatePayloads.map((rec, i) => ({
        key: `update-${String(rec.id)}-${i}`,
        id: rec.id,
        operation: "update" as const,
        status: "applied" as const,
      })),
    ];
    return { applied, ignored: [], rejected: [] };
  }

  const chunks = skBuildBatch({
    resource,
    create: createPayloads,
    update: updatePayloads,
    resourceDefinition,
    maxOpsPerBatch,
  });

  const resolvedFetch =
    fetchFn ??
    ((url: string, init: RequestInit) => {
      const extraHeaders = getHeaders?.() ?? {};
      return fetch(url, {
        ...init,
        headers: {
          Accept: "application/json",
          ...(init.headers as Record<string, string>),
          ...extraHeaders,
        },
      });
    });

  const outcome = await skRunBatch({
    apiUrl,
    resource,
    chunks,
    fetchFn: resolvedFetch,
  });

  const updateIdSet = new Set(updatePayloads.map((u) => String(u.id)));
  const toRowOutcome = (
    r: { id?: string | number; status: "applied" | "ignored" | "rejected"; reason?: string; error?: { message?: string } },
    idx: number
  ): SkAiApplyRowOutcome => ({
    key: r.id !== undefined ? `${String(r.id)}-${idx}` : `op-${idx}`,
    id: r.id,
    operation: r.id !== undefined && updateIdSet.has(String(r.id)) ? "update" : "create",
    status: r.status,
    message: r.error?.message ?? r.reason,
  });

  return {
    applied: outcome.applied.map((r, i) => toRowOutcome({ ...r, status: "applied" }, i)),
    ignored: outcome.ignored.map((r, i) => toRowOutcome({ ...r, status: "ignored" }, i)),
    rejected: outcome.rejected.map((r, i) => toRowOutcome({ ...r, status: "rejected" }, i)),
    requestId: outcome.requestId,
  };
}
