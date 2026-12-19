/** Intersects requested table features with user permissions and field capabilities. */
import type {
  SkDataTableFeatures,
  SkEffectiveAccess,
  SkExportFormat,
  SkFeatureKey,
  SkPermissionMap,
  SkResolvedFeature,
  SkResolvedFeaturesResult,
  SkResourceDefinition,
  SkResponsiveColumn,
  SkSelectionMode,
} from "../core/types";
import { skGetAllowedContractOperatorsForField } from "../contract/skQueryValidator";
import { skIsFieldReadable, skIsFieldWritable } from "../contract/skResourceDefinition";
import { skCan } from "./skCan";
import { skResolvePermissionName } from "./skPermissionMap";

export interface SkResolveFeaturesInput<TData = Record<string, any>> {
  requestedFeatures?: SkDataTableFeatures;
  resource?: string;
  access?: SkEffectiveAccess | null;
  resourceDefinition?: SkResourceDefinition | null;
  columns: SkResponsiveColumn<TData>[];
  permissionMap?: SkPermissionMap;
  persistKey?: string;
  isLocalMode?: boolean;
}

const DEFAULT_REQUESTED: Required<SkDataTableFeatures> = {
  sorting: true,
  filters: true,
  pagination: true,
  search: false,
  selection: "none",
  columnPicker: true,
  density: true,
  export: false,
  rowActions: false,
  create: false,
  savedViews: true,
  import: false,
  bulkEdit: false,
  aiAssist: false,
};

function makeFeature(enabled: boolean, reason: SkResolvedFeature["reason"]): SkResolvedFeature {
  return { enabled, reason };
}

export function skResolveFeatures<TData = Record<string, any>>({
  requestedFeatures,
  resource,
  access,
  resourceDefinition,
  columns,
  permissionMap,
  persistKey,
  isLocalMode = !resource,
}: SkResolveFeaturesInput<TData>): SkResolvedFeaturesResult {
  const req = { ...DEFAULT_REQUESTED, ...(requestedFeatures ?? {}) };
  const enforcePermissions = !isLocalMode || access !== undefined;
  const targetResource = resource ?? "local";

  const hasPerm = (action: string): boolean => {
    if (!enforcePermissions) return true;
    const perm = skResolvePermissionName(targetResource, action, permissionMap);
    return skCan(access, perm);
  };

  const readableCols = columns.filter((col) => {
    if (!resourceDefinition) return true;
    const def = resourceDefinition.fields[col.key];
    return def ? skIsFieldReadable(def) : true;
  });

  const readableFields = readableCols.map((c) => c.key);

  const writableFields = resourceDefinition
    ? Object.values(resourceDefinition.fields)
        .filter((f) => skIsFieldWritable(f))
        .map((f) => f.name)
    : readableFields;

  const primaryKey = resourceDefinition?.primaryKey ?? "id";
  const sensitiveSet = new Set(resourceDefinition?.sensitiveFields ?? []);
  const nonSensitiveWritableFields = resourceDefinition
    ? Object.values(resourceDefinition.fields)
        .filter(
          (f) =>
            f.name !== primaryKey &&
            f.name !== "id" &&
            skIsFieldWritable(f) &&
            f.sensitive !== true &&
            !sensitiveSet.has(f.name)
        )
        .map((f) => f.name)
    : columns
        .filter((col) => col.key !== "id" && col.key !== "createdAt" && col.sensitive !== true)
        .map((col) => col.key);

  const sortableFields = readableCols
    .filter((col) => {
      if (col.sortable === false) return false;
      if (!resourceDefinition) return true;
      const def = resourceDefinition.fields[col.key];
      return def ? def.sortable === true : false;
    })
    .map((c) => c.key);

  const filterableFields = readableCols
    .filter((col) => {
      if (col.filterable === false) return false;
      if (!resourceDefinition) return true;
      const def = resourceDefinition.fields[col.key];
      return def ? skGetAllowedContractOperatorsForField(def).length > 0 : false;
    })
    .map((c) => c.key);

  const searchableFields = readableCols
    .filter((col) => {
      if (col.searchable === false) return false;
      if (!resourceDefinition) return true;
      const def = resourceDefinition.fields[col.key];
      return def ? def.searchable === true : false;
    })
    .map((c) => c.key);

  const canShow = hasPerm("show");
  const canEdit = hasPerm("edit");
  const canDelete = hasPerm("delete");
  const canCreate = hasPerm("create");
  const canExportPerm = hasPerm("export");

  const requestedExportFormats: SkExportFormat[] =
    req.export === true ? ["csv", "xlsx"] : Array.isArray(req.export) ? req.export : [];
  const exportRequested = requestedExportFormats.length > 0;
  const exportEnabled = exportRequested && canExportPerm && readableFields.length > 0;

  const sortingFeature = !req.sorting
    ? makeFeature(false, "not_requested")
    : sortableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const filtersFeature = !req.filters
    ? makeFeature(false, "not_requested")
    : filterableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const searchFeature = !req.search
    ? makeFeature(false, "not_requested")
    : searchableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const paginationFeature = !req.pagination
    ? makeFeature(false, "not_requested")
    : makeFeature(true, "allowed");

  const exportFeature = !exportRequested
    ? makeFeature(false, "not_requested")
    : !canExportPerm
    ? makeFeature(false, "no_permission")
    : readableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const canImportPerm = permissionMap?.import ? hasPerm("import") : canCreate || canEdit;
  const importRequested = Boolean(req.import);
  const importFeature = !importRequested
    ? makeFeature(false, "not_requested")
    : !canImportPerm
    ? makeFeature(false, "no_permission")
    : nonSensitiveWritableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const canBulkEditPerm = permissionMap?.bulkEdit ? hasPerm("bulkEdit") : canEdit;
  const bulkEditRequested = Boolean(req.bulkEdit);
  const bulkEditFeature = !bulkEditRequested
    ? makeFeature(false, "not_requested")
    : !canBulkEditPerm
    ? makeFeature(false, "no_permission")
    : nonSensitiveWritableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const serverFeatures = resourceDefinition?.table_settings?.features;
  const aiAssistRequested =
    Boolean(req.aiAssist) ||
    (Array.isArray(serverFeatures) && serverFeatures.includes("aiAssist"));
  const canAiAssistPerm = permissionMap?.aiAssist ? hasPerm("aiAssist") : canEdit;
  const aiAssistFeature = !aiAssistRequested
    ? makeFeature(false, "not_requested")
    : !canAiAssistPerm
    ? makeFeature(false, "no_permission")
    : nonSensitiveWritableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const hasAnyBulkAction = canDelete || exportEnabled || bulkEditFeature.enabled;
  const selectionRequested = Boolean(req.selection && req.selection !== "none");
  const selectionFeature = !selectionRequested
    ? makeFeature(false, "not_requested")
    : !hasAnyBulkAction
    ? makeFeature(false, "no_permission")
    : makeFeature(true, "allowed");

  const bulkFeature = !selectionRequested
    ? makeFeature(false, "not_requested")
    : !hasAnyBulkAction
    ? makeFeature(false, "no_permission")
    : makeFeature(true, "allowed");

  const anyRowActionAllowed = canShow || canEdit || canDelete;
  const rowActionsFeature = !req.rowActions
    ? makeFeature(false, "not_requested")
    : !anyRowActionAllowed
    ? makeFeature(false, "no_permission")
    : makeFeature(true, "allowed");

  const createFeature = !req.create
    ? makeFeature(false, "not_requested")
    : !canCreate
    ? makeFeature(false, "no_permission")
    : makeFeature(true, "allowed");

  const columnsFeature = !req.columnPicker
    ? makeFeature(false, "not_requested")
    : readableFields.length === 0
    ? makeFeature(false, "no_capable_fields")
    : makeFeature(true, "allowed");

  const densityFeature = !req.density
    ? makeFeature(false, "not_requested")
    : makeFeature(true, "allowed");

  const savedViewsFeature = !req.savedViews
    ? makeFeature(false, "not_requested")
    : makeFeature(true, "allowed");

  const persistenceFeature = !persistKey
    ? makeFeature(false, "not_requested")
    : makeFeature(true, "allowed");

  const selectionMode: SkSelectionMode = selectionFeature.enabled
    ? (req.selection as SkSelectionMode)
    : "none";

  const features: Record<SkFeatureKey, SkResolvedFeature> = {
    sorting: sortingFeature,
    filters: filtersFeature,
    search: searchFeature,
    pagination: paginationFeature,
    selection: selectionFeature,
    rowActions: rowActionsFeature,
    bulk: bulkFeature,
    create: createFeature,
    export: exportFeature,
    columns: columnsFeature,
    density: densityFeature,
    savedViews: savedViewsFeature,
    persistence: persistenceFeature,
    import: importFeature,
    bulkEdit: bulkEditFeature,
    aiAssist: aiAssistFeature,
  };

  return {
    features,
    rowActions: {
      show: req.rowActions ? canShow : false,
      edit: req.rowActions ? canEdit : false,
      delete: req.rowActions ? canDelete : false,
    },
    readableFields,
    writableFields,
    sortableFields,
    filterableFields,
    searchableFields,
    allowedExportFormats: exportEnabled ? requestedExportFormats : [],
    selectionMode,
    importAccess: {
      canCreate: importFeature.enabled ? canCreate : false,
      canUpdate: importFeature.enabled ? canEdit : false,
    },
  };
}
