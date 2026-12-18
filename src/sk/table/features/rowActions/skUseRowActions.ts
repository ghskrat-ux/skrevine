/** Independent row actions hook backed by Refine useDelete and useUpdate (pessimistic). */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDelete, useInvalidate, useNotification, useUpdate, type BaseRecord } from "@refinedev/core";
import type {
  SkContractHttpError,
  SkFeatureResult,
  SkResolvedRowActions,
  SkResourceDefinition,
} from "../../core/types";
import { skGetRetryAfterSeconds, skNormalizeFieldErrors } from "../../contract/skEnvelope";

export interface SkUseRowActionsOptions<TData extends BaseRecord = BaseRecord> {
  enabled?: boolean;
  allowedActions?: SkResolvedRowActions;
  resource?: string;
  resourceDefinition?: SkResourceDefinition | null;
  rowKey?: (row: TData) => string | number;
  onShowRow?: (row: TData) => void;
  onEditRow?: (row: TData) => void;
  onDeleteRow?: (row: TData) => void | Promise<void>;
  onLocalDelete?: (idKey: string) => void;
  onLocalUpdate?: (idKey: string, values: Partial<TData>) => void;
}

export interface SkRowActionsState<TData = BaseRecord> {
  allowedActions: SkResolvedRowActions;
  openRowKey: string | null;
  confirmDeleteKey: string | null;
  showRecord: TData | null;
  editRecord: TData | null;
  isMutating: boolean;
  fieldErrors: Record<string, string | string[]>;
  formError: string | null;
  retryAfterSeconds: number;
}

export interface SkRowActionsActions<TData = BaseRecord> {
  setOpenRowKey: React.Dispatch<React.SetStateAction<string | null>>;
  setConfirmDeleteKey: React.Dispatch<React.SetStateAction<string | null>>;
  openShow: (row: TData) => void;
  closeShow: () => void;
  openEdit: (row: TData) => void;
  closeEdit: () => void;
  submitEdit: (values: Partial<TData>) => Promise<void>;
  deleteRow: (row: TData) => Promise<void>;
}

const DEFAULT_ALLOWED_ACTIONS: SkResolvedRowActions = {
  show: true,
  edit: true,
  delete: true,
};
const DEFAULT_ROW_KEY = (row: Record<string, any>) =>
  (row.id as string | number) ?? JSON.stringify(row);

export function skUseRowActions<TData extends BaseRecord = BaseRecord>({
  enabled = true,
  allowedActions = DEFAULT_ALLOWED_ACTIONS,
  resource,
  resourceDefinition,
  rowKey = DEFAULT_ROW_KEY as (row: TData) => string | number,
  onShowRow,
  onEditRow,
  onDeleteRow,
  onLocalDelete,
  onLocalUpdate,
}: SkUseRowActionsOptions<TData> = {}): SkFeatureResult<
  SkRowActionsState<TData>,
  SkRowActionsActions<TData>
> {
  const [openRowKey, setOpenRowKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [showRecord, setShowRecord] = useState<TData | null>(null);
  const [editRecord, setEditRecord] = useState<TData | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);

  const { mutateAsync: deleteAsync, mutation: deleteMutation } = useDelete<TData>();
  const { mutateAsync: updateAsync, mutation: updateMutation } = useUpdate<TData>();
  const invalidate = useInvalidate();
  const { open: notify } = useNotification();

  const anyAllowed =
    enabled && (allowedActions.show || allowedActions.edit || allowedActions.delete);

  useEffect(() => {
    if (!anyAllowed || retryAfterSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRetryAfterSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [anyAllowed, retryAfterSeconds]);

  const openShow = useCallback(
    (row: TData) => {
      if (!anyAllowed || !allowedActions.show) return;
      setOpenRowKey(null);
      if (onShowRow) onShowRow(row);
      else setShowRecord(row);
    },
    [allowedActions.show, anyAllowed, onShowRow]
  );

  const closeShow = useCallback(() => setShowRecord(null), []);

  const openEdit = useCallback(
    (row: TData) => {
      if (!anyAllowed || !allowedActions.edit) return;
      setOpenRowKey(null);
      setFieldErrors({});
      setFormError(null);
      if (onEditRow) onEditRow(row);
      else setEditRecord(row);
    },
    [allowedActions.edit, anyAllowed, onEditRow]
  );

  const closeEdit = useCallback(() => {
    setEditRecord(null);
    setFieldErrors({});
    setFormError(null);
  }, []);

  const submitEdit = useCallback(
    async (values: Partial<TData>) => {
      if (!anyAllowed || !allowedActions.edit || !editRecord || retryAfterSeconds > 0) return;
      const id = rowKey(editRecord);
      setFieldErrors({});
      setFormError(null);

      try {
        if (!resource) {
          onLocalUpdate?.(String(id), values);
          setEditRecord(null);
          return;
        }

        const resp = await updateAsync({
          resource,
          id,
          values,
          mutationMode: "pessimistic",
          meta: { resourceDefinition },
        });

        const notice = (resp as unknown as { ignoredNotice?: string }).ignoredNotice;
        if (notice) {
          notify?.({
            type: "progress",
            message: notice === "already_deleted" ? "already deleted" : "newer version on server",
          });
          await invalidate({ resource, invalidates: ["list", "detail"] });
        }

        setEditRecord(null);
      } catch (err) {
        const ce = err as SkContractHttpError;
        const retrySec = skGetRetryAfterSeconds(ce);
        if (retrySec) setRetryAfterSeconds(retrySec);
        if (ce.errors) setFieldErrors(skNormalizeFieldErrors(ce.errors));
        setFormError(ce.message || "Update failed");
      }
    },
    [
      allowedActions.edit,
      anyAllowed,
      editRecord,
      invalidate,
      notify,
      onLocalUpdate,
      resource,
      resourceDefinition,
      retryAfterSeconds,
      rowKey,
      updateAsync,
    ]
  );

  const deleteRow = useCallback(
    async (row: TData) => {
      if (!anyAllowed || !allowedActions.delete || retryAfterSeconds > 0) return;
      const id = rowKey(row);
      const idKey = String(id);
      try {
        if (onDeleteRow) {
          await onDeleteRow(row);
        } else if (resource) {
          const resp = await deleteAsync({
            resource,
            id,
            mutationMode: "pessimistic",
            meta: { resourceDefinition },
          });
          const notice = (resp as unknown as { ignoredNotice?: string }).ignoredNotice;
          if (notice) {
            notify?.({
              type: "progress",
              message: notice === "already_deleted" ? "already deleted" : "newer version on server",
            });
            await invalidate({ resource, invalidates: ["list"] });
          }
        } else {
          onLocalDelete?.(idKey);
        }
        setOpenRowKey(null);
        setConfirmDeleteKey(null);
      } catch (err) {
        const retrySec = skGetRetryAfterSeconds(err);
        if (retrySec) setRetryAfterSeconds(retrySec);
      }
    },
    [
      allowedActions.delete,
      anyAllowed,
      deleteAsync,
      invalidate,
      notify,
      onDeleteRow,
      onLocalDelete,
      resource,
      resourceDefinition,
      retryAfterSeconds,
      rowKey,
    ]
  );

  const state = useMemo<SkRowActionsState<TData>>(
    () =>
      anyAllowed
        ? {
            allowedActions,
            openRowKey,
            confirmDeleteKey,
            showRecord,
            editRecord,
            isMutating: deleteMutation.isPending || updateMutation.isPending,
            fieldErrors,
            formError,
            retryAfterSeconds,
          }
        : {
            allowedActions: { show: false, edit: false, delete: false },
            openRowKey: null,
            confirmDeleteKey: null,
            showRecord: null,
            editRecord: null,
            isMutating: false,
            fieldErrors: {},
            formError: null,
            retryAfterSeconds: 0,
          },
    [
      allowedActions,
      anyAllowed,
      confirmDeleteKey,
      deleteMutation.isPending,
      editRecord,
      fieldErrors,
      formError,
      openRowKey,
      retryAfterSeconds,
      showRecord,
      updateMutation.isPending,
    ]
  );

  const actions = useMemo<SkRowActionsActions<TData>>(
    () =>
      anyAllowed
        ? {
            setOpenRowKey,
            setConfirmDeleteKey,
            openShow,
            closeShow,
            openEdit,
            closeEdit,
            submitEdit,
            deleteRow,
          }
        : {
            setOpenRowKey: () => {},
            setConfirmDeleteKey: () => {},
            openShow: () => {},
            closeShow: () => {},
            openEdit: () => {},
            closeEdit: () => {},
            submitEdit: async () => {},
            deleteRow: async () => {},
          },
    [anyAllowed, closeEdit, closeShow, deleteRow, openEdit, openShow, submitEdit]
  );

  return useMemo(() => ({ enabled: anyAllowed, state, actions }), [actions, anyAllowed, state]);
}
