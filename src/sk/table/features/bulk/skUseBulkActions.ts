/** Independent bulk actions hook backed by Refine useDeleteMany (pessimistic). */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDeleteMany, useInvalidate, type BaseRecord } from "@refinedev/core";
import type { SkBatchRunOutcome } from "../../contract/skBatch";
import { skGetRetryAfterSeconds } from "../../contract/skEnvelope";
import type { SkFeatureResult, SkResourceDefinition } from "../../core/types";

export interface SkBulkSummaryItem {
  id: string;
  message: string;
}

export interface SkBulkSummary {
  appliedCount: number;
  ignoredCount: number;
  rejected: SkBulkSummaryItem[];
}

export interface SkUseBulkActionsOptions<TData extends BaseRecord = BaseRecord> {
  enabled?: boolean;
  canDelete?: boolean;
  resource?: string;
  resourceDefinition?: SkResourceDefinition | null;
  selectedRows?: TData[];
  selectedKeys?: string[];
  rowKey?: (row: TData) => string | number;
  onBulkDelete?: (rows: TData[]) => void | Promise<void>;
  onLocalBulkDelete?: (ids: string[]) => void;
  onKeepRejectedIds?: (rejectedIds: string[]) => void;
}

export interface SkBulkActionsState {
  confirmBulkDelete: boolean;
  isDeleting: boolean;
  lastSummary: SkBulkSummary | null;
  retryAfterSeconds: number;
}

export interface SkBulkActionsActions {
  requestBulkDelete: () => void;
  cancelBulkDelete: () => void;
  confirmBulkDeleteAction: () => Promise<void>;
  clearSummary: () => void;
}

const EMPTY_ROWS: any[] = [];
const EMPTY_STRINGS: string[] = [];
const DEFAULT_ROW_KEY = (row: Record<string, any>) =>
  (row.id as string | number) ?? JSON.stringify(row);

export function skUseBulkActions<TData extends BaseRecord = BaseRecord>({
  enabled = true,
  canDelete = true,
  resource,
  resourceDefinition,
  selectedRows = EMPTY_ROWS as TData[],
  selectedKeys = EMPTY_STRINGS,
  rowKey = DEFAULT_ROW_KEY as (row: TData) => string | number,
  onBulkDelete,
  onLocalBulkDelete,
  onKeepRejectedIds,
}: SkUseBulkActionsOptions<TData> = {}): SkFeatureResult<
  SkBulkActionsState,
  SkBulkActionsActions
> {
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [lastSummary, setLastSummary] = useState<SkBulkSummary | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);

  const { mutateAsync: deleteManyAsync, mutation } = useDeleteMany<TData>();
  const invalidate = useInvalidate();

  useEffect(() => {
    if (!enabled || retryAfterSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRetryAfterSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, retryAfterSeconds]);

  const requestBulkDelete = useCallback(() => {
    if (!enabled || !canDelete || selectedKeys.length === 0) return;
    setConfirmBulkDelete(true);
  }, [canDelete, enabled, selectedKeys.length]);

  const cancelBulkDelete = useCallback(() => {
    setConfirmBulkDelete(false);
  }, []);

  const clearSummary = useCallback(() => {
    setLastSummary(null);
  }, []);

  const confirmBulkDeleteAction = useCallback(async () => {
    if (!enabled || !canDelete || selectedKeys.length === 0 || retryAfterSeconds > 0) return;

    try {
      if (onBulkDelete) {
        await onBulkDelete(selectedRows);
        setLastSummary({
          appliedCount: selectedRows.length,
          ignoredCount: 0,
          rejected: [],
        });
        onKeepRejectedIds?.([]);
      } else if (resource) {
        const ids =
          selectedRows.length > 0 ? selectedRows.map((r) => rowKey(r)) : selectedKeys;
        const resp = await deleteManyAsync({
          resource,
          ids,
          mutationMode: "pessimistic",
          meta: { resourceDefinition },
        });
        const outcome = (resp as unknown as { batchOutcome?: SkBatchRunOutcome<TData> })
          .batchOutcome;
        if (outcome) {
          const rejected = outcome.rejected.map((r) => ({
            id: String(r.id ?? ""),
            message: r.error?.message ?? r.reason ?? "Rejected",
          }));
          setLastSummary({
            appliedCount: outcome.applied.length,
            ignoredCount: outcome.ignored.length,
            rejected,
          });
          onKeepRejectedIds?.(rejected.map((r) => r.id).filter(Boolean));
        } else {
          setLastSummary({
            appliedCount: ids.length,
            ignoredCount: 0,
            rejected: [],
          });
          onKeepRejectedIds?.([]);
        }
        await invalidate({ resource, invalidates: ["list"] });
      } else {
        onLocalBulkDelete?.(selectedKeys);
        setLastSummary({
          appliedCount: selectedKeys.length,
          ignoredCount: 0,
          rejected: [],
        });
        onKeepRejectedIds?.([]);
      }
      setConfirmBulkDelete(false);
    } catch (err) {
      const retrySec = skGetRetryAfterSeconds(err);
      if (retrySec) {
        setRetryAfterSeconds(retrySec);
      }
    }
  }, [
    canDelete,
    deleteManyAsync,
    enabled,
    invalidate,
    onBulkDelete,
    onKeepRejectedIds,
    onLocalBulkDelete,
    resource,
    resourceDefinition,
    retryAfterSeconds,
    rowKey,
    selectedKeys,
    selectedRows,
  ]);

  const state = useMemo<SkBulkActionsState>(
    () =>
      enabled
        ? {
            confirmBulkDelete,
            isDeleting: mutation.isPending,
            lastSummary,
            retryAfterSeconds,
          }
        : {
            confirmBulkDelete: false,
            isDeleting: false,
            lastSummary: null,
            retryAfterSeconds: 0,
          },
    [confirmBulkDelete, enabled, lastSummary, mutation.isPending, retryAfterSeconds]
  );

  const actions = useMemo<SkBulkActionsActions>(
    () =>
      enabled
        ? {
            requestBulkDelete,
            cancelBulkDelete,
            confirmBulkDeleteAction,
            clearSummary,
          }
        : {
            requestBulkDelete: () => {},
            cancelBulkDelete: () => {},
            confirmBulkDeleteAction: async () => {},
            clearSummary: () => {},
          },
    [cancelBulkDelete, clearSummary, confirmBulkDeleteAction, enabled, requestBulkDelete]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
