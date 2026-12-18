/** Executes chunked POST /batch import operations with UUIDv7, cancellation, progress, and partial retry. */
import { skBuildBatch, skRunBatch } from "../contract/skBatch";
import { skGetRetryAfterSeconds } from "../contract/skEnvelope";
import { DEFAULT_SK_LIMITS } from "../contract/skResourceDefinition";
import type { SkResourceDefinition } from "../core/types";
import type {
  SkImportEvaluatedRow,
  SkImportExecutionItemResult,
  SkImportExecutionResult,
} from "./types";

export interface SkQueuedImportOp {
  rowNumber: number;
  op: "create" | "update";
  id?: string | number;
  payload: Record<string, unknown>;
}

export function skExtractImportOps(rows: SkImportEvaluatedRow[]): SkQueuedImportOp[] {
  const ops: SkQueuedImportOp[] = [];
  for (const row of rows) {
    if (row.status === "new") {
      ops.push({
        rowNumber: row.rowNumber,
        op: "create",
        payload: { ...row.coercedValues },
      });
    } else if (row.status === "update" && row.matchedId !== undefined && row.updatePatch) {
      ops.push({
        rowNumber: row.rowNumber,
        op: "update",
        id: row.matchedId,
        payload: { id: row.matchedId, ...row.updatePatch },
      });
    }
  }
  return ops;
}

export interface SkRunImportBatchOptions {
  apiUrl: string;
  resource: string;
  ops: SkQueuedImportOp[];
  resourceDefinition?: SkResourceDefinition | null;
  chunkSize?: number;
  fetchFn?: (url: string, init: RequestInit) => Promise<Response>;
  getHeaders?: () => Record<string, string>;
  shouldCancel?: () => boolean;
  onProgress?: (snapshot: SkImportExecutionResult) => void;
}

export async function skRunImportBatches({
  apiUrl,
  resource,
  ops,
  resourceDefinition,
  chunkSize,
  fetchFn,
  getHeaders,
  shouldCancel,
  onProgress,
}: SkRunImportBatchOptions): Promise<SkImportExecutionResult> {
  const maxBatch = Math.min(
    100,
    chunkSize ?? resourceDefinition?.limits?.maxBatchOps ?? DEFAULT_SK_LIMITS.maxBatchOps
  );
  const limit = Math.max(1, maxBatch);

  const defaultFetch = async (url: string, init: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(getHeaders?.() ?? {}),
      ...((init.headers as Record<string, string>) ?? {}),
    };
    return fetch(url, { ...init, headers });
  };
  const runner = fetchFn ?? defaultFetch;

  const items: SkImportExecutionItemResult[] = [];
  let appliedCount = 0;
  let ignoredCount = 0;
  let rejectedCount = 0;
  let processedOps = 0;
  let cancelled = false;
  let retryAfterSeconds = 0;
  let fatalError: string | null = null;

  const makeSnapshot = (): SkImportExecutionResult => ({
    totalOps: ops.length,
    processedOps,
    appliedCount,
    ignoredCount,
    rejectedCount,
    cancelled,
    retryAfterSeconds,
    fatalError,
    items: [...items],
  });

  onProgress?.(makeSnapshot());

  for (let i = 0; i < ops.length; i += limit) {
    if (shouldCancel?.()) {
      cancelled = true;
      break;
    }

    const slice = ops.slice(i, i + limit);
    const createSlice = slice.filter((s) => s.op === "create").map((s) => s.payload);
    const updateSlice = slice
      .filter((s) => s.op === "update" && s.id !== undefined)
      .map((s) => ({ ...s.payload, id: s.id as string | number }));

    const chunks = skBuildBatch({
      resource,
      create: createSlice,
      update: updateSlice,
      resourceDefinition,
      maxOpsPerBatch: limit,
    });

    const orderedOps = [
      ...slice.filter((s) => s.op === "create"),
      ...slice.filter((s) => s.op === "update" && s.id !== undefined),
    ];

    try {
      const outcome = await skRunBatch({
        apiUrl: apiUrl.replace(/\/+$/, ""),
        resource,
        chunks,
        atomic: false,
        throwOnSingleReject: false,
        fetchFn: runner,
      });

      const appliedById = new Map(
        outcome.applied.filter((r) => r.id !== undefined).map((r) => [String(r.id), r])
      );
      const ignoredById = new Map(
        outcome.ignored.filter((r) => r.id !== undefined).map((r) => [String(r.id), r])
      );
      const rejectedById = new Map(
        outcome.rejected.filter((r) => r.id !== undefined).map((r) => [String(r.id), r])
      );

      const chunkBodyCreates = chunks[0]?.body?.[resource]?.create ?? [];
      let createIdx = 0;

      for (const opItem of orderedOps) {
        let lookupId = opItem.id !== undefined ? String(opItem.id) : undefined;
        if (opItem.op === "create") {
          const builtCreate = chunkBodyCreates[createIdx] as Record<string, unknown> | undefined;
          if (builtCreate?.id !== undefined) {
            lookupId = String(builtCreate.id);
          }
          createIdx += 1;
        }

        const appHit = lookupId ? appliedById.get(lookupId) : undefined;
        const ignHit = lookupId ? ignoredById.get(lookupId) : undefined;
        const rejHit = lookupId ? rejectedById.get(lookupId) : undefined;

        if (rejHit) {
          rejectedCount += 1;
          items.push({
            rowNumber: opItem.rowNumber,
            op: opItem.op,
            id: rejHit.id ?? lookupId,
            status: "rejected",
            message: rejHit.error?.message ?? rejHit.reason ?? "Rejected",
            payload: opItem.payload,
          });
        } else if (ignHit) {
          ignoredCount += 1;
          items.push({
            rowNumber: opItem.rowNumber,
            op: opItem.op,
            id: ignHit.id ?? lookupId,
            status: "ignored",
            message: ignHit.reason ?? "Ignored",
            payload: opItem.payload,
          });
        } else if (
          appHit ||
          (outcome.rejected.length === 0 &&
            outcome.ignored.length === 0 &&
            outcome.applied.length >= orderedOps.length)
        ) {
          appliedCount += 1;
          items.push({
            rowNumber: opItem.rowNumber,
            op: opItem.op,
            id: appHit?.id ?? lookupId,
            status: "applied",
            payload: opItem.payload,
          });
        } else {
          rejectedCount += 1;
          items.push({
            rowNumber: opItem.rowNumber,
            op: opItem.op,
            id: lookupId,
            status: "rejected",
            message: "No server response for operation",
            payload: opItem.payload,
          });
        }
      }

      processedOps += orderedOps.length;
      onProgress?.(makeSnapshot());
    } catch (err) {
      const retrySec = skGetRetryAfterSeconds(err);
      if (retrySec) retryAfterSeconds = retrySec;
      fatalError = err instanceof Error ? err.message : "Batch request failed";
      for (const opItem of orderedOps) {
        rejectedCount += 1;
        items.push({
          rowNumber: opItem.rowNumber,
          op: opItem.op,
          id: opItem.id,
          status: "rejected",
          message: fatalError,
          payload: opItem.payload,
        });
      }
      processedOps += orderedOps.length;
      onProgress?.(makeSnapshot());
      break;
    }
  }

  const finalSnapshot = makeSnapshot();
  onProgress?.(finalSnapshot);
  return finalSnapshot;
}
