/** Independent bulk edit hook using chunked POST /batch updates with partial-success retry. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInvalidate } from "@refinedev/core";
import { skBuildBatch, skRunBatch } from "../contract/skBatch";
import { skGetRetryAfterSeconds } from "../contract/skEnvelope";
import { DEFAULT_SK_LIMITS } from "../contract/skResourceDefinition";
import type { SkFeatureResult } from "../core/types";
import { SK_NON_BULK_MEDIA_TYPES } from "../../media/types";
import { skResolveWritableFields } from "../import/skUseImport";
import { skBuildBulkPatch, skBuildBulkUpdateOps } from "./skBuildBulkPatch";
import type {
  SkBulkEditActions,
  SkBulkEditExecutionResult,
  SkBulkEditFieldDraft,
  SkBulkEditState,
  SkUseBulkEditOptions,
} from "./types";

const EMPTY_KEYS: string[] = [];

const DISABLED_STATE: SkBulkEditState = {
  isOpen: false,
  writableFields: [],
  selectedCount: 0,
  fieldDrafts: {},
  enabledFields: [],
  isSubmitting: false,
  retryAfterSeconds: 0,
  result: null,
};

const DISABLED_ACTIONS: SkBulkEditActions = {
  open: () => {},
  close: () => {},
  toggleField: () => {},
  setFieldClear: () => {},
  setFieldValue: () => {},
  applyBulkEdit: async () => {},
  retryFailed: async () => {},
  clearResult: () => {},
};

function createBlankDrafts(keys: string[]): Record<string, SkBulkEditFieldDraft> {
  const out: Record<string, SkBulkEditFieldDraft> = {};
  for (const key of keys) {
    out[key] = { enabled: false, clear: false, value: "" };
  }
  return out;
}

export function skUseBulkEdit<TData extends Record<string, unknown> = Record<string, unknown>>({
  enabled = true,
  resource,
  resourceDefinition,
  columns,
  selectedKeys = EMPTY_KEYS,
  apiUrl = "/api",
  getHeaders,
  chunkSize,
  onLocalBulkUpdate,
  onKeepRejectedIds,
}: SkUseBulkEditOptions<TData>): SkFeatureResult<SkBulkEditState, SkBulkEditActions> {
  const invalidate = useInvalidate();

  const colsSig = JSON.stringify(
    columns.map((c) => [c.key, c.header, c.cellType, c.sensitive ?? false])
  );
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  const defSig = resourceDefinition ? JSON.stringify(resourceDefinition) : "";
  const defRef = useRef(resourceDefinition);
  defRef.current = resourceDefinition;

  const writableFields = useMemo(
    () =>
      skResolveWritableFields(columnsRef.current, defRef.current).filter(
        (field) =>
          !(SK_NON_BULK_MEDIA_TYPES as readonly string[]).includes(field.type)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colsSig, defSig]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [fieldDrafts, setFieldDrafts] = useState<Record<string, SkBulkEditFieldDraft>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);
  const [result, setResult] = useState<SkBulkEditExecutionResult | null>(null);

  const getHeadersRef = useRef(getHeaders);
  getHeadersRef.current = getHeaders;
  const onLocalBulkUpdateRef = useRef(onLocalBulkUpdate);
  onLocalBulkUpdateRef.current = onLocalBulkUpdate;
  const onKeepRejectedIdsRef = useRef(onKeepRejectedIds);
  onKeepRejectedIdsRef.current = onKeepRejectedIds;
  const lastPatchRef = useRef<Record<string, unknown>>({});

  useEffect(() => {
    if (!enabled || retryAfterSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRetryAfterSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, retryAfterSeconds]);

  const open = useCallback(() => {
    if (!enabled || selectedKeys.length === 0) return;
    setFieldDrafts(createBlankDrafts(writableFields.map((f) => f.key)));
    setResult(null);
    setIsOpen(true);
  }, [enabled, selectedKeys.length, writableFields]);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const clearResult = useCallback(() => {
    setResult(null);
  }, []);

  const toggleField = useCallback((fieldKey: string, nextEnabled: boolean) => {
    setFieldDrafts((prev) => {
      const cur = prev[fieldKey] ?? { enabled: false, clear: false, value: "" };
      return {
        ...prev,
        [fieldKey]: { ...cur, enabled: nextEnabled },
      };
    });
  }, []);

  const setFieldClear = useCallback((fieldKey: string, clear: boolean) => {
    setFieldDrafts((prev) => {
      const cur = prev[fieldKey] ?? { enabled: true, clear: false, value: "" };
      return {
        ...prev,
        [fieldKey]: { ...cur, clear, value: clear ? "" : cur.value },
      };
    });
  }, []);

  const setFieldValue = useCallback((fieldKey: string, value: unknown) => {
    setFieldDrafts((prev) => {
      const cur = prev[fieldKey] ?? { enabled: true, clear: false, value: "" };
      return {
        ...prev,
        [fieldKey]: { ...cur, value, clear: false },
      };
    });
  }, []);

  const runBatchForIds = useCallback(
    async (ids: string[], patch: Record<string, unknown>) => {
      if (ids.length === 0 || Object.keys(patch).length === 0) return;
      lastPatchRef.current = patch;
      setIsSubmitting(true);

      if (!resource) {
        onLocalBulkUpdateRef.current?.(ids, patch);
        setResult({
          total: ids.length,
          processed: ids.length,
          appliedCount: ids.length,
          ignoredCount: 0,
          rejected: [],
          fatalError: null,
        });
        onKeepRejectedIdsRef.current?.([]);
        setIsSubmitting(false);
        return;
      }

      const maxOps = Math.min(
        100,
        chunkSize ?? defRef.current?.limits?.maxBatchOps ?? DEFAULT_SK_LIMITS.maxBatchOps
      );
      const ops = skBuildBulkUpdateOps(ids, patch);
      const chunks = skBuildBatch({
        resource,
        update: ops,
        resourceDefinition: defRef.current,
        maxOpsPerBatch: maxOps,
      });

      const runner = async (url: string, init: RequestInit): Promise<Response> => {
        const headers: Record<string, string> = {
          Accept: "application/json",
          ...(getHeadersRef.current?.() ?? {}),
          ...((init.headers as Record<string, string>) ?? {}),
        };
        return fetch(url, { ...init, headers });
      };

      try {
        const outcome = await skRunBatch({
          apiUrl: apiUrl.replace(/\/+$/, ""),
          resource,
          chunks,
          atomic: false,
          throwOnSingleReject: false,
          fetchFn: runner,
        });

        const rejected = outcome.rejected.map((r) => ({
          id: String(r.id ?? ""),
          message: r.error?.message ?? r.reason ?? "Rejected",
        }));

        setResult({
          total: ids.length,
          processed: ids.length,
          appliedCount: outcome.applied.length,
          ignoredCount: outcome.ignored.length,
          rejected,
          fatalError: null,
        });

        onKeepRejectedIdsRef.current?.(rejected.map((r) => r.id).filter(Boolean));
        if (outcome.applied.length > 0) {
          await invalidate({ resource, invalidates: ["list"] });
        }
      } catch (err) {
        const retrySec = skGetRetryAfterSeconds(err);
        if (retrySec) setRetryAfterSeconds(retrySec);
        const msg = err instanceof Error ? err.message : "Bulk update failed";
        setResult({
          total: ids.length,
          processed: 0,
          appliedCount: 0,
          ignoredCount: 0,
          rejected: ids.map((id) => ({ id, message: msg })),
          fatalError: msg,
        });
      } finally {
        setIsSubmitting(false);
      }
    },
    [apiUrl, chunkSize, invalidate, resource]
  );

  const applyBulkEdit = useCallback(async () => {
    if (!enabled || selectedKeys.length === 0 || isSubmitting || retryAfterSeconds > 0) return;
    const patch = skBuildBulkPatch({
      fieldDrafts,
      writableFields,
      resourceDefinition: defRef.current,
    });
    await runBatchForIds(selectedKeys, patch);
  }, [
    enabled,
    fieldDrafts,
    isSubmitting,
    retryAfterSeconds,
    runBatchForIds,
    selectedKeys,
    writableFields,
  ]);

  const retryFailed = useCallback(async () => {
    if (!enabled || !result || result.rejected.length === 0 || isSubmitting) return;
    const failedIds = result.rejected.map((r) => r.id).filter(Boolean);
    await runBatchForIds(failedIds, lastPatchRef.current);
  }, [enabled, isSubmitting, result, runBatchForIds]);

  const enabledFields = useMemo(
    () => writableFields.filter((f) => Boolean(fieldDrafts[f.key]?.enabled)),
    [fieldDrafts, writableFields]
  );

  const state = useMemo<SkBulkEditState>(
    () =>
      enabled
        ? {
            isOpen,
            writableFields,
            selectedCount: selectedKeys.length,
            fieldDrafts,
            enabledFields,
            isSubmitting,
            retryAfterSeconds,
            result,
          }
        : DISABLED_STATE,
    [
      enabled,
      enabledFields,
      fieldDrafts,
      isOpen,
      isSubmitting,
      result,
      retryAfterSeconds,
      selectedKeys.length,
      writableFields,
    ]
  );

  const actions = useMemo<SkBulkEditActions>(
    () =>
      enabled
        ? {
            open,
            close,
            toggleField,
            setFieldClear,
            setFieldValue,
            applyBulkEdit,
            retryFailed,
            clearResult,
          }
        : DISABLED_ACTIONS,
    [applyBulkEdit, clearResult, close, enabled, open, retryFailed, setFieldClear, setFieldValue, toggleField]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
