/** Type definitions for spreadsheet import parsing, mapping, matching, validation, and batch execution. */
import type {
  SkCellType,
  SkFieldType,
  SkFilterOption,
  SkOpResultStatus,
  SkResourceDefinition,
  SkResponsiveColumn,
} from "../core/types";

export type SkImportStep = "upload" | "mapping" | "match" | "preview" | "result";

export interface SkImportWritableField {
  key: string;
  label: string;
  labelEn?: string;
  type: SkFieldType;
  required: boolean;
  options?: SkFilterOption[];
  cellType?: SkCellType;
}

export interface SkSpreadsheetParseOptions {
  sheetName?: string;
  headerRowIndex?: number;
  maxFileSizeBytes?: number;
  maxRows?: number;
}

export interface SkSpreadsheetParseResult {
  fileName: string;
  fileSize: number;
  sheetNames: string[];
  activeSheet: string;
  headerRowIndex: number;
  headers: string[];
  rows: Array<Record<string, unknown>>;
  sampleRowsByColumn: Record<string, string[]>;
  rawMatrix: unknown[][];
  totalRows: number;
}

export type SkImportColumnMapping = Record<string, string>;

export interface SkImportMatchNormalizerOptions {
  ignoreCase: boolean;
  trimWhitespace: boolean;
  normalizeArabicDigits: boolean;
}

export type SkImportOnMatchPolicy = "update" | "skip" | "create";
export type SkImportUpdateScope = "nonEmpty" | "allMapped";
export type SkImportOnUnmatchedPolicy = "create" | "skip";

export interface SkImportMatchPolicy {
  matchKeys: string[];
  normalizer: SkImportMatchNormalizerOptions;
  onMatch: SkImportOnMatchPolicy;
  updateScope: SkImportUpdateScope;
  onUnmatched: SkImportOnUnmatchedPolicy;
}

export type SkImportRowStatus = "new" | "update" | "skip" | "error" | "conflict";

export interface SkImportCellDiff {
  field: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface SkImportEvaluatedRow {
  rowNumber: number;
  rawRow: Record<string, unknown>;
  coercedValues: Record<string, unknown>;
  updatePatch?: Record<string, unknown>;
  status: SkImportRowStatus;
  matchedId?: string | number;
  matchedRecord?: Record<string, unknown>;
  diffs: SkImportCellDiff[];
  errors: string[];
  reason?: string;
}

export interface SkImportPreviewSummary {
  total: number;
  counts: Record<SkImportRowStatus, number>;
  rows: SkImportEvaluatedRow[];
}

export interface SkImportExecutionItemResult {
  rowNumber: number;
  op: "create" | "update";
  id?: string | number;
  status: SkOpResultStatus;
  message?: string;
  payload: Record<string, unknown>;
}

export interface SkImportExecutionResult {
  totalOps: number;
  processedOps: number;
  appliedCount: number;
  ignoredCount: number;
  rejectedCount: number;
  cancelled: boolean;
  retryAfterSeconds: number;
  fatalError: string | null;
  items: SkImportExecutionItemResult[];
}

export interface SkUseImportOptions<TData extends Record<string, unknown> = Record<string, unknown>> {
  enabled?: boolean;
  canCreate?: boolean;
  canUpdate?: boolean;
  resource?: string;
  resourceDefinition?: SkResourceDefinition | null;
  columns: SkResponsiveColumn<TData>[];
  localRows?: TData[];
  rowKey?: (row: TData) => string | number;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  maxFileSizeBytes?: number;
  maxRows?: number;
  chunkSize?: number;
  isAr?: boolean;
  onLocalImport?: (creates: Array<Record<string, unknown>>, updates: Array<{ id: string | number; patch: Record<string, unknown> }>) => void;
  onCompleted?: () => void;
}

export interface SkImportState {
  isOpen: boolean;
  step: SkImportStep;
  writableFields: SkImportWritableField[];
  canCreate: boolean;
  canUpdate: boolean;
  isParsing: boolean;
  parseError: string | null;
  parsed: SkSpreadsheetParseResult | null;
  mapping: SkImportColumnMapping;
  duplicateHeaders: string[];
  confirmedDuplicateHeaders: boolean;
  unmappedRequiredFields: SkImportWritableField[];
  matchPolicy: SkImportMatchPolicy;
  isPreparingPreview: boolean;
  previewError: string | null;
  preview: SkImportPreviewSummary | null;
  isExecuting: boolean;
  execution: SkImportExecutionResult | null;
}

export interface SkImportActions {
  open: () => void;
  close: () => void;
  reset: () => void;
  setStep: (step: SkImportStep) => void;
  uploadFile: (file: File) => Promise<void>;
  selectSheet: (sheetName: string) => Promise<void>;
  setHeaderRowIndex: (rowIndex: number) => Promise<void>;
  setFieldMapping: (fieldKey: string, sourceHeader: string) => void;
  runAutoMap: () => void;
  clearMapping: () => void;
  setConfirmedDuplicateHeaders: (confirmed: boolean) => void;
  setMatchPolicy: (updater: SkImportMatchPolicy | ((prev: SkImportMatchPolicy) => SkImportMatchPolicy)) => void;
  preparePreview: () => Promise<boolean>;
  executeImport: () => Promise<void>;
  cancelImport: () => void;
  retryFailedRows: () => Promise<void>;
  downloadRejectedCsv: () => void;
}
