/** Type definitions for permission-aware bulk edit feature. */
import type { SkResourceDefinition, SkResponsiveColumn } from "../core/types";
import type { SkImportWritableField } from "../import/types";

export interface SkBulkEditFieldDraft {
  enabled: boolean;
  clear: boolean;
  value: unknown;
}

export interface SkBulkEditRejectedItem {
  id: string;
  message: string;
}

export interface SkBulkEditExecutionResult {
  total: number;
  processed: number;
  appliedCount: number;
  ignoredCount: number;
  rejected: SkBulkEditRejectedItem[];
  fatalError: string | null;
}

export interface SkUseBulkEditOptions<TData extends Record<string, unknown> = Record<string, unknown>> {
  enabled?: boolean;
  resource?: string;
  resourceDefinition?: SkResourceDefinition | null;
  columns: SkResponsiveColumn<TData>[];
  selectedKeys?: string[];
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  chunkSize?: number;
  isAr?: boolean;
  onLocalBulkUpdate?: (ids: string[], patch: Record<string, unknown>) => void;
  onKeepRejectedIds?: (rejectedIds: string[]) => void;
}

export interface SkBulkEditState {
  isOpen: boolean;
  writableFields: SkImportWritableField[];
  selectedCount: number;
  fieldDrafts: Record<string, SkBulkEditFieldDraft>;
  enabledFields: SkImportWritableField[];
  isSubmitting: boolean;
  retryAfterSeconds: number;
  result: SkBulkEditExecutionResult | null;
}

export interface SkBulkEditActions {
  open: () => void;
  close: () => void;
  toggleField: (fieldKey: string, enabled: boolean) => void;
  setFieldClear: (fieldKey: string, clear: boolean) => void;
  setFieldValue: (fieldKey: string, value: unknown) => void;
  applyBulkEdit: () => Promise<void>;
  retryFailed: () => Promise<void>;
  clearResult: () => void;
}
