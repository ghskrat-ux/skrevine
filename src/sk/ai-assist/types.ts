/** Shared types for the copy/paste AI assist module and future AiLiveAdapter stub. */
import type { z } from "zod";
import type { SkResourceDefinition, SkResponsiveColumn } from "../table/core/types";

export type SkAiTaskMode = "update" | "create" | "both";

export type SkAiJsonFieldSpec =
  | "string"
  | "number"
  | "boolean"
  | "string[]"
  | "number[]"
  | {
      type: "string" | "number" | "boolean" | "enum" | "array";
      values?: string[];
      min?: number;
      max?: number;
      required?: boolean;
      description?: string;
    };

export interface SkAiServerTaskDef {
  id: string;
  label: string;
  labelEn?: string;
  description?: string;
  descriptionEn?: string;
  template: string;
  responseSchema: Record<string, SkAiJsonFieldSpec>;
  mode: SkAiTaskMode;
}

export interface SkAiValidationIssue {
  rowIndex: number;
  id?: string | number;
  field?: string;
  code:
    | "INVALID_JSON"
    | "SCHEMA_ERROR"
    | "MISSING_ID"
    | "UNKNOWN_ID"
    | "CREATE_NOT_ALLOWED"
    | "UPDATE_NOT_ALLOWED"
    | "READ_ONLY_FIELD"
    | "FORBIDDEN_FIELD"
    | "SENSITIVE_FIELD"
    | "INVALID_ENUM"
    | "OUT_OF_RANGE"
    | "INVALID_TYPE"
    | "TASK_RULE";
  message: string;
}

export interface SkAiTaskValidationContext<TData = Record<string, unknown>> {
  existingRowsById: Map<string, TData>;
  resourceDefinition?: SkResourceDefinition | null;
  columns: SkResponsiveColumn<TData>[];
  isAr: boolean;
}

export interface SkAiTaskDef<TData = Record<string, unknown>> {
  id: string;
  label: string;
  labelEn?: string;
  description?: string;
  descriptionEn?: string;
  mode: SkAiTaskMode;
  template: string;
  templateEn?: string;
  responseSchemaDescription: string;
  schema: z.ZodTypeAny;
  defaultEditableFields?: string[];
  validate?: (
    row: Record<string, unknown>,
    rowIndex: number,
    ctx: SkAiTaskValidationContext<TData>
  ) => SkAiValidationIssue[];
  source?: "builtin" | "server" | "custom";
}

export interface SkAiPromptBatch {
  index: number;
  total: number;
  rowCount: number;
  charCount: number;
  prompt: string;
  rowIds: Array<string | number>;
}

export interface SkAiExtractResult {
  ok: boolean;
  data?: unknown;
  rawJson?: string;
  errorCode?: "EMPTY_INPUT" | "NO_JSON_FOUND" | "INVALID_JSON" | "TRUNCATED_JSON";
  errorMessage?: string;
}

export type SkAiReviewRowStatus = "new" | "update" | "unchanged" | "error";

export interface SkAiReviewRow<TData = Record<string, unknown>> {
  key: string;
  rowIndex: number;
  status: SkAiReviewRowStatus;
  id?: string | number;
  original?: TData;
  proposed: Record<string, unknown>;
  changedFields: string[];
  excluded: boolean;
  errors: SkAiValidationIssue[];
}

export interface SkAiValidationResult<TData = Record<string, unknown>> {
  ok: boolean;
  extractError?: SkAiExtractResult;
  rows: SkAiReviewRow<TData>[];
  issues: SkAiValidationIssue[];
  summary: {
    total: number;
    newCount: number;
    updateCount: number;
    unchangedCount: number;
    errorCount: number;
  };
  repairPrompt: string;
}

export interface SkAiApplyRowOutcome {
  key: string;
  id?: string | number;
  operation: "create" | "update";
  status: "applied" | "ignored" | "rejected";
  message?: string;
}

export interface SkAiApplyResult {
  applied: SkAiApplyRowOutcome[];
  ignored: SkAiApplyRowOutcome[];
  rejected: SkAiApplyRowOutcome[];
  requestId?: string;
}

/**
 * Future-phase adapter interface ONLY (do NOT implement in client without backend ephemeral tokens).
 * Planned for Phase 2: Gemini Live API audio/video streaming via short-lived server-issued tokens.
 */
export interface AiLiveAdapter {
  readonly kind: "gemini-live";
  connect?: (options: { ephemeralTokenEndpoint: string; signal?: AbortSignal }) => Promise<void>;
  disconnect?: () => Promise<void>;
  sendText?: (text: string) => Promise<void>;
  isConnected?: () => boolean;
}
