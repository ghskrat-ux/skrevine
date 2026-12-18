/** Independent record creation hook backed by Refine useCreate (pessimistic). */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCreate, useInvalidate, type BaseRecord } from "@refinedev/core";
import { skGetRetryAfterSeconds, skNormalizeFieldErrors } from "../../contract/skEnvelope";
import type {
  SkContractHttpError,
  SkFeatureResult,
  SkResourceDefinition,
} from "../../core/types";

export interface SkUseCreateRecordOptions<TData extends BaseRecord = BaseRecord> {
  enabled?: boolean;
  resource?: string;
  resourceDefinition?: SkResourceDefinition | null;
  onCreateRecord?: (values: Partial<TData>) => void | Promise<void>;
  onLocalCreate?: (values: Partial<TData>) => void;
}

export interface SkCreateRecordState {
  isOpen: boolean;
  isCreating: boolean;
  fieldErrors: Record<string, string | string[]>;
  formError: string | null;
  retryAfterSeconds: number;
}

export interface SkCreateRecordActions<TData = BaseRecord> {
  open: () => void;
  close: () => void;
  submitCreate: (values: Partial<TData>) => Promise<void>;
}

export function skUseCreateRecord<TData extends BaseRecord = BaseRecord>({
  enabled = true,
  resource,
  resourceDefinition,
  onCreateRecord,
  onLocalCreate,
}: SkUseCreateRecordOptions<TData> = {}): SkFeatureResult<
  SkCreateRecordState,
  SkCreateRecordActions<TData>
> {
  const [isOpen, setIsOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);

  const { mutateAsync: createAsync, mutation } = useCreate<TData>();
  const invalidate = useInvalidate();

  useEffect(() => {
    if (!enabled || retryAfterSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRetryAfterSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, retryAfterSeconds]);

  const open = useCallback(() => {
    if (!enabled) return;
    setFieldErrors({});
    setFormError(null);
    setIsOpen(true);
  }, [enabled]);

  const close = useCallback(() => {
    setIsOpen(false);
    setFieldErrors({});
    setFormError(null);
  }, []);

  const submitCreate = useCallback(
    async (values: Partial<TData>) => {
      if (!enabled || retryAfterSeconds > 0) return;
      setFieldErrors({});
      setFormError(null);
      try {
        if (onCreateRecord) {
          await onCreateRecord(values);
        } else if (resource) {
          await createAsync({
            resource,
            values,
            meta: { resourceDefinition },
          });
          await invalidate({ resource, invalidates: ["list"] });
        } else {
          onLocalCreate?.(values);
        }
        setIsOpen(false);
      } catch (err) {
        const ce = err as SkContractHttpError;
        const retrySec = skGetRetryAfterSeconds(ce);
        if (retrySec) setRetryAfterSeconds(retrySec);
        if (ce.errors) setFieldErrors(skNormalizeFieldErrors(ce.errors));
        setFormError(ce.message || "Create failed");
      }
    },
    [
      createAsync,
      enabled,
      invalidate,
      onCreateRecord,
      onLocalCreate,
      resource,
      resourceDefinition,
      retryAfterSeconds,
    ]
  );

  const state = useMemo<SkCreateRecordState>(
    () =>
      enabled
        ? {
            isOpen,
            isCreating: mutation.isPending,
            fieldErrors,
            formError,
            retryAfterSeconds,
          }
        : {
            isOpen: false,
            isCreating: false,
            fieldErrors: {},
            formError: null,
            retryAfterSeconds: 0,
          },
    [enabled, fieldErrors, formError, isOpen, mutation.isPending, retryAfterSeconds]
  );

  const actions = useMemo<SkCreateRecordActions<TData>>(
    () =>
      enabled
        ? { open, close, submitCreate }
        : {
            open: () => {},
            close: () => {},
            submitCreate: async () => {},
          },
    [close, enabled, open, submitCreate]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
