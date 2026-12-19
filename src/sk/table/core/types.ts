/** Shared TypeScript contracts and types for the sk/table layer. */
import type React from "react";
import type { CrudFilter, CrudOperators, CrudSort, HttpError, LogicalFilter } from "@refinedev/core";
import type { SkGeoOptions } from "../../media/geo/types";
import type { SkMediaStorageConfig } from "../../media/types";
import type { SkScanConfig } from "../../media/targets/types";
import type { SkAiServerTaskDef } from "../../ai-assist/types";

export type SkFieldType =
  | "string"
  | "int"
  | "decimal"
  | "date"
  | "datetime"
  | "bool"
  | "uuid"
  | "file"
  | "image"
  | "barcode"
  | "audio"
  | "video"
  | "signature"
  | "location";

export type SkContractOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "in" | "like";

export interface SkFilterOption {
  label: string;
  labelEn?: string;
  value: string;
}

export interface SkFieldDefinition {
  name: string;
  type: SkFieldType;
  label?: string;
  labelEn?: string;
  read?: boolean;
  write?: boolean;
  filterable?: boolean | SkContractOperator[];
  sortable?: boolean;
  searchable?: boolean;
  sensitive?: boolean;
  required?: boolean;
  options?: SkFilterOption[];
  accept?: string | string[];
  maxSizeMB?: number;
  maxDurationSec?: number;
  multiple?: boolean;
  facing?: "user" | "environment";
  allowTextUrlImport?: boolean;
  storage?: SkMediaStorageConfig;
  scan?: SkScanConfig;
  geo?: SkGeoOptions;
  min?: number;
  max?: number;
}

export interface SkResourceLimits {
  maxPerPage?: number;
  defaultPerPage?: number;
  maxSort?: number;
  maxFilterConditions?: number;
  maxQChars?: number;
  maxBatchOps?: number;
}

export interface SkResourceDefinition {
  resource: string;
  fields: Record<string, SkFieldDefinition>;
  limits?: SkResourceLimits;
  primaryKey?: string;
  sensitiveFields?: string[];
  ai_tasks?: SkAiServerTaskDef[];
  table_settings?: {
    features?: string[];
    [key: string]: unknown;
  };
}

export interface SkEnvelopeMeta {
  next?: string | null;
  prev?: string | null;
  total?: number;
  request_id?: string;
  [key: string]: unknown;
}

export interface SkEnvelopeErrorDetail {
  field?: string;
  message?: string;
  code?: string;
}

export interface SkEnvelopeErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown> | SkEnvelopeErrorDetail[];
  retry_after?: number;
}

export interface SkEnvelopeSuccess<T = unknown> {
  ok: true;
  data: T;
  meta?: SkEnvelopeMeta;
}

export interface SkEnvelopeFailure {
  ok: false;
  error: SkEnvelopeErrorBody;
  meta?: SkEnvelopeMeta;
}

export type SkEnvelope<T = unknown> = SkEnvelopeSuccess<T> | SkEnvelopeFailure;

export type SkOpResultStatus = "applied" | "rejected" | "ignored" | "rolled_back";

export interface SkOpResult<T = Record<string, unknown>> {
  id?: string | number;
  status: SkOpResultStatus;
  data?: T;
  reason?: "newer_version" | "already_deleted" | string;
  error?: SkEnvelopeErrorBody;
}

export interface SkBatchResourceOps<T = Record<string, unknown>> {
  create?: T[];
  update?: Array<{ id: string | number } & Partial<T>>;
  delete?: Array<string | number>;
}

export type SkBatchRequestBody<T = Record<string, unknown>> = Record<string, SkBatchResourceOps<T>>;

export interface SkContractHttpError extends HttpError {
  code?: string;
  requestId?: string;
  details?: Record<string, unknown> | SkEnvelopeErrorDetail[];
  retryAfter?: number;
}

export interface SkEffectiveAccess {
  userId: string;
  name?: string;
  email?: string;
  role?: string;
  permissions: string[];
  deny?: string[];
  scope?: Record<string, unknown>;
}

export type SkPermissionAction = "list" | "show" | "create" | "edit" | "delete" | "export" | string;

export type SkPermissionMap = Partial<Record<SkPermissionAction, string>>;

export type SkFeatureKey =
  | "sorting"
  | "filters"
  | "search"
  | "pagination"
  | "selection"
  | "rowActions"
  | "bulk"
  | "create"
  | "export"
  | "columns"
  | "density"
  | "savedViews"
  | "persistence"
  | "import"
  | "bulkEdit"
  | "aiAssist";

export type SkFeatureReason = "allowed" | "not_requested" | "no_permission" | "no_capable_fields";

export interface SkResolvedFeature {
  enabled: boolean;
  reason: SkFeatureReason;
}

export interface SkResolvedRowActions {
  show: boolean;
  edit: boolean;
  delete: boolean;
}

export interface SkResolvedFeaturesResult {
  features: Record<SkFeatureKey, SkResolvedFeature>;
  rowActions: SkResolvedRowActions;
  readableFields: string[];
  writableFields: string[];
  sortableFields: string[];
  filterableFields: string[];
  searchableFields: string[];
  allowedExportFormats: SkExportFormat[];
  selectionMode: SkSelectionMode;
  importAccess?: {
    canCreate: boolean;
    canUpdate: boolean;
  };
}

export interface SkFeatureResult<TState, TActions> {
  state: TState;
  actions: TActions;
  enabled: boolean;
}

export type SkFilterType =
  | "text"
  | "number"
  | "numberRange"
  | "select"
  | "multiSelect"
  | "date"
  | "dateRange"
  | "boolean";

export type SkFilterOperator = Extract<
  CrudOperators,
  "contains" | "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "between" | "in"
>;

export interface SkColumnFilterConfig {
  type: SkFilterType;
  operator?: SkFilterOperator;
  allowedOperators?: SkFilterOperator[];
  placeholder?: string;
  options?: SkFilterOption[];
  allowOperatorSwitch?: boolean;
  scan?: boolean | SkScanConfig;
}

export type SkFiltersSchema = Record<string, SkColumnFilterConfig>;

export interface SkColumnFilterState {
  value: unknown;
  operator: SkFilterOperator;
}

export type SkFilterSourceMode = "auto" | "server" | "manual";

export type SkColumnPriority = 1 | 2 | 3 | 4 | 5;

export interface SkTableBreakpoint {
  minWidth: number;
  maxColumns: number;
}

export type SkResponsiveTableMode = "auto" | "scroll" | "cards" | "collapse";

export type SkTableDensity = "compact" | "normal" | "comfortable";

export type SkCellType =
  | "text"
  | "number"
  | "currency"
  | "date"
  | "badge"
  | "boolean"
  | "link"
  | "image"
  | "file"
  | "barcode"
  | "audio"
  | "video"
  | "signature"
  | "location";

export type SkBadgeColor = "emerald" | "amber" | "rose" | "sky" | "slate";

export interface SkCellOptions {
  currency?: string;
  locale?: string;
  badgeMap?: Record<
    string,
    {
      label?: string;
      labelEn?: string;
      color?: SkBadgeColor;
    }
  >;
  hrefPrefix?: string;
  linkLabel?: string;
  imageAltField?: string;
  trueLabel?: string;
  falseLabel?: string;
  accept?: string | string[];
  maxSizeMB?: number;
  maxDurationSec?: number;
  multiple?: boolean;
  facing?: "user" | "environment";
  uploadUrl?: string;
  storage?: SkMediaStorageConfig;
  scan?: SkScanConfig;
  geo?: SkGeoOptions;
}

export type SkSelectionMode = "none" | "single" | "multiple";

export type SkExportFormat = "csv" | "xlsx";

export type SkActionPriority = "primary" | "secondary" | "overflow";

export type SkToolbarOverflowMode = "auto" | "always" | "never";

export interface SkToolbarConfig {
  overflow?: SkToolbarOverflowMode;
  maxVisible?: number;
  actionPriorities?: Partial<Record<string, SkActionPriority>>;
}

export interface SkDataTableFeatures {
  sorting?: boolean;
  filters?: boolean;
  pagination?: boolean;
  search?: boolean;
  selection?: SkSelectionMode;
  columnPicker?: boolean;
  density?: boolean;
  export?: SkExportFormat[] | boolean;
  rowActions?: boolean;
  create?: boolean;
  savedViews?: boolean;
  import?: boolean | { maxFileSizeBytes?: number; maxRows?: number; chunkSize?: number };
  bulkEdit?: boolean;
  aiAssist?: boolean;
}

export interface SkStorageAdapter {
  getItem: (key: string) => string | null | Promise<string | null>;
  setItem: (key: string, value: string) => void | Promise<void>;
  removeItem: (key: string) => void | Promise<void>;
}

export interface SkSavedView {
  id: string;
  name: string;
  visibleColumns?: string[];
  columnOrder?: string[];
  density?: SkTableDensity;
  pageSize?: number;
  filters?: Record<string, SkColumnFilterState>;
  sorters?: CrudSort[];
}

export interface SkPersistedTableState {
  visibleColumns?: string[];
  columnOrder?: string[];
  density?: SkTableDensity;
  pageSize?: number;
  filters?: Record<string, SkColumnFilterState>;
  sorters?: CrudSort[];
  savedViews?: SkSavedView[];
  activeViewId?: string | null;
  permissionSignature?: string;
}

export interface SkResponsiveColumn<TData = Record<string, any>> {
  key: string;
  header: string;
  priority?: SkColumnPriority;
  align?: "start" | "end";
  sortable?: boolean;
  searchable?: boolean;
  filterable?: boolean;
  sensitive?: boolean;
  cellType?: SkCellType;
  cellOptions?: SkCellOptions;
  render?: (row: TData) => React.ReactNode;
}

export interface SkUseFiltersProps {
  enabled?: boolean;
  columns?: SkFiltersSchema;
  serverFilters?: SkFiltersSchema | null;
  source?: SkFilterSourceMode;
  initialValues?: Record<string, SkColumnFilterState>;
  onChange?: (filters: LogicalFilter[]) => void;
}

export interface SkUseFiltersReturn {
  schema: SkFiltersSchema;
  serverSchema: SkFiltersSchema | null;
  activeSource: "server" | "manual";
  values: Record<string, SkColumnFilterState>;
  crudFilters: LogicalFilter[];
  activeCount: number;
  hasColumnFilter: (field: string) => boolean;
  getColumnConfig: (field: string) => SkColumnFilterConfig | undefined;
  getColumnState: (field: string) => SkColumnFilterState | undefined;
  setColumnFilter: (field: string, value: unknown, operator?: SkFilterOperator) => void;
  setColumnOperator: (field: string, operator: SkFilterOperator) => void;
  replaceAllValues: (nextValues: Record<string, SkColumnFilterState>) => void;
  clearColumnFilter: (field: string) => void;
  clearAllFilters: () => void;
}

export interface SkQueryValidationInput {
  resourceDefinition?: SkResourceDefinition | null;
  filters?: CrudFilter[];
  sorters?: CrudSort[];
  q?: string;
  perPage?: number;
}
