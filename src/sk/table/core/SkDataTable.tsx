/** Contract-compliant, permission-aware SkDataTable shell composing modular sk/table features. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { BaseRecord, CrudSort } from "@refinedev/core";
import { SkBulkActionsBar } from "../features/bulk";
import { SkColumnPicker } from "../features/columns";
import { SkCreateButton, SkCreateModal } from "../features/create";
import { SkDensitySwitcher } from "../features/density";
import { SkExportButtons, type SkExportFilePayload } from "../features/export";
import { SkFilterChips } from "../features/filters";
import { SkPagination } from "../features/pagination";
import { SkRowActionsMenu, SkRowEditModal } from "../features/rowActions";
import { SkSavedViewsMenu } from "../features/savedViews";
import { SkSearchInput } from "../features/search";
import { SkImportButton, SkImportWizard } from "../import";
import { SkBulkEditModal } from "../bulkEdit";
import { SkResponsiveTable, SkRowShowModal } from "../ui";
import { skUseTable } from "./skUseTable";
import type {
  SkDataTableFeatures,
  SkEffectiveAccess,
  SkFilterSourceMode,
  SkFiltersSchema,
  SkPermissionMap,
  SkResolvedFeaturesResult,
  SkResourceDefinition,
  SkResponsiveColumn,
  SkResponsiveTableMode,
  SkStorageAdapter,
  SkTableBreakpoint,
  SkTableDensity,
} from "./types";

export interface SkDataTableProps<TData extends BaseRecord = BaseRecord> {
  columns: SkResponsiveColumn<TData>[];
  data?: TData[];
  resource?: string;
  rowKey?: (row: TData) => string | number;
  mode?: SkResponsiveTableMode;
  features?: SkDataTableFeatures;
  access?: SkEffectiveAccess | null;
  resourceDefinition?: SkResourceDefinition;
  permissionMap?: SkPermissionMap;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  includeTotal?: boolean;
  persistKey?: string;
  storageAdapter?: SkStorageAdapter;
  initialDensity?: SkTableDensity;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  columnFilters?: SkFiltersSchema;
  filterSource?: SkFilterSourceMode;
  enableServerFilters?: boolean;
  breakpoints?: SkTableBreakpoint[];
  initialSorters?: CrudSort[];
  exportFilename?: string;
  maxExportRows?: number;
  onExportFile?: (payload: SkExportFilePayload) => void | Promise<void>;
  onShowRow?: (row: TData) => void;
  onEditRow?: (row: TData) => void;
  onDeleteRow?: (row: TData) => void | Promise<void>;
  onBulkDelete?: (rows: TData[]) => void | Promise<void>;
  onCreateRecord?: (values: Partial<TData>) => void | Promise<void>;
  onSelectionChange?: (selectedRows: TData[], selectedKeys: string[]) => void;
  onResolvedFeatures?: (resolved: SkResolvedFeaturesResult) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  primaryActions?: React.ReactNode;
  edgeToEdgeMobile?: boolean;
  isAr?: boolean;
}

function formatFilterChipValue(val: unknown, isAr: boolean): string {
  if (Array.isArray(val)) {
    return val.filter((v) => v !== "" && v !== undefined && v !== null).join(" – ");
  }
  if (typeof val === "boolean") {
    return val ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No";
  }
  return String(val ?? "");
}

export function SkDataTable<TData extends BaseRecord = BaseRecord>({
  columns,
  data,
  resource,
  rowKey = (row) => (row.id as string | number) ?? JSON.stringify(row),
  mode = "auto",
  features: requestedFeatures,
  access,
  resourceDefinition,
  permissionMap,
  apiUrl = "/api",
  getHeaders,
  includeTotal = false,
  persistKey,
  storageAdapter,
  initialDensity = "normal",
  initialPageSize = 5,
  pageSizeOptions = [5, 10, 25, 50, 100, 200],
  columnFilters,
  filterSource = "auto",
  enableServerFilters = true,
  breakpoints,
  initialSorters,
  exportFilename = "sk-table-export",
  maxExportRows = 5000,
  onExportFile,
  onShowRow,
  onEditRow,
  onDeleteRow,
  onBulkDelete,
  onCreateRecord,
  onSelectionChange,
  onResolvedFeatures,
  loading: externalLoading,
  error: externalError,
  onRetry,
  emptyMessage,
  primaryActions,
  edgeToEdgeMobile = false,
  isAr = true,
}: SkDataTableProps<TData>) {
  const [openMenu, setOpenMenu] = useState<"columns" | "views" | null>(null);
  const toolbarMenuRef = useRef<HTMLDivElement | null>(null);

  const table = skUseTable<TData>({
    resource,
    data,
    columns,
    features: requestedFeatures,
    access,
    resourceDefinition,
    permissionMap,
    apiUrl,
    getHeaders,
    includeTotal,
    persistKey,
    storageAdapter,
    initialDensity,
    initialPageSize,
    initialSorters,
    enableServerFilters,
    columnFilters,
    filterSource,
    breakpoints,
    rowKey,
    exportFilename,
    maxExportRows,
    onExportFile,
    onShowRow,
    onEditRow,
    onDeleteRow,
    onBulkDelete,
    onCreateRecord,
    onSelectionChange,
    isAr,
  });

  const {
    isLocalMode,
    resolvedFeatures,
    displayedRows,
    totalCount,
    listErrorRetryAfter,
    containerRef,
    containerWidth,
    expandedRows,
    toggleRowExpanded,
    skFilters,
    sortingFeature,
    searchFeature,
    paginationFeature,
    selectionFeature,
    columnsFeature,
    densityFeature,
    savedViewsFeature,
    exportFeature,
    rowActionsFeature,
    bulkFeature,
    createFeature,
    importFeature,
    bulkEditFeature,
    tableQuery,
  } = table;

  const onResolvedFeaturesRef = useRef(onResolvedFeatures);
  onResolvedFeaturesRef.current = onResolvedFeatures;
  const lastResolvedSigRef = useRef<string>("");

  useEffect(() => {
    const fn = onResolvedFeaturesRef.current;
    if (!fn) return;
    const sig = JSON.stringify(resolvedFeatures);
    if (sig !== lastResolvedSigRef.current) {
      lastResolvedSigRef.current = sig;
      fn(resolvedFeatures);
    }
  }, [resolvedFeatures]);

  const rowActionsActionsRef = useRef(rowActionsFeature.actions);
  rowActionsActionsRef.current = rowActionsFeature.actions;

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (toolbarMenuRef.current && !toolbarMenuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-sk-row-actions='true']")) {
        rowActionsActionsRef.current.setOpenRowKey(null);
        rowActionsActionsRef.current.setConfirmDeleteKey(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const colMetaMap = useMemo(
    () => new Map(columnsFeature.state.readableColumns.map((c) => [c.key, c])),
    [columnsFeature.state.readableColumns]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];
    if (searchFeature.enabled && searchFeature.state.debouncedQuery) {
      chips.push({
        id: "__search__",
        label: isAr
          ? `بحث: "${searchFeature.state.debouncedQuery}"`
          : `Search: "${searchFeature.state.debouncedQuery}"`,
        onRemove: searchFeature.actions.clearQuery,
      });
    }
    if (resolvedFeatures.features.filters.enabled) {
      for (const f of skFilters.crudFilters) {
        const colHeader = colMetaMap.get(f.field)?.header ?? f.field;
        chips.push({
          id: f.field,
          label: `${colHeader}: ${formatFilterChipValue(f.value, isAr)}`,
          onRemove: () => skFilters.clearColumnFilter(f.field),
        });
      }
    }
    return chips;
  }, [
    colMetaMap,
    isAr,
    resolvedFeatures.features.filters.enabled,
    searchFeature.actions.clearQuery,
    searchFeature.enabled,
    searchFeature.state.debouncedQuery,
    skFilters,
  ]);

  const showToolbar =
    createFeature.enabled ||
    importFeature.enabled ||
    columnsFeature.enabled ||
    densityFeature.enabled ||
    savedViewsFeature.enabled ||
    exportFeature.enabled ||
    Boolean(primaryActions);

  const toolbarNode = showToolbar ? (
    <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 sm:px-3 sm:py-2 border-b border-slate-200 bg-slate-50/60 min-w-0 max-w-full">
      <div
        ref={toolbarMenuRef}
        className="flex flex-wrap items-center gap-1.5 sm:gap-2 relative min-w-0 max-w-full"
      >
        <SkCreateButton
          enabled={createFeature.enabled}
          onClick={createFeature.actions.open}
          isAr={isAr}
        />

        <SkImportButton
          enabled={importFeature.enabled}
          onClick={importFeature.actions.open}
          isAr={isAr}
        />

        <SkColumnPicker
          enabled={columnsFeature.enabled}
          isOpen={openMenu === "columns"}
          onToggleOpen={() => setOpenMenu((m) => (m === "columns" ? null : "columns"))}
          columns={columnsFeature.state.readableColumns}
          columnOrder={columnsFeature.state.columnOrder}
          hiddenByUser={columnsFeature.state.hiddenByUser}
          visibleCount={columnsFeature.state.orderedColumnKeys.length}
          onToggleVisibility={(key) => {
            columnsFeature.actions.toggleVisibility(key);
            savedViewsFeature.actions.setActiveViewId(null);
          }}
          onMoveColumn={(key, dir) => {
            columnsFeature.actions.moveColumn(key, dir);
            savedViewsFeature.actions.setActiveViewId(null);
          }}
          onResetColumns={() => {
            columnsFeature.actions.resetColumns();
            savedViewsFeature.actions.setActiveViewId(null);
          }}
          isAr={isAr}
        />

        <SkDensitySwitcher
          enabled={densityFeature.enabled}
          density={densityFeature.state.density}
          onChange={(next) => {
            densityFeature.actions.setDensity(next);
            savedViewsFeature.actions.setActiveViewId(null);
          }}
          isAr={isAr}
        />

        <SkSavedViewsMenu
          enabled={savedViewsFeature.enabled}
          isOpen={openMenu === "views"}
          onToggleOpen={() => setOpenMenu((m) => (m === "views" ? null : "views"))}
          views={savedViewsFeature.state.views}
          activeViewId={savedViewsFeature.state.activeViewId}
          onSaveView={(name) =>
            savedViewsFeature.actions.saveView(name, {
              visibleColumns: columnsFeature.state.orderedColumnKeys,
              columnOrder: columnsFeature.state.columnOrder,
              density: densityFeature.state.density,
              pageSize: paginationFeature.state.pageSize,
              filters: { ...skFilters.values },
              sorters: sortingFeature.state.sorters,
            })
          }
          onApplyView={(view) => {
            savedViewsFeature.actions.applyView(view, (clean) => {
              if (clean.columnOrder && clean.columnOrder.length > 0) {
                const readableSet = new Set(resolvedFeatures.readableFields);
                const valid = clean.columnOrder.filter((k) => readableSet.has(k));
                const missing = resolvedFeatures.readableFields.filter((k) => !valid.includes(k));
                columnsFeature.actions.setColumnOrder([...valid, ...missing]);
              }
              if (clean.visibleColumns && clean.visibleColumns.length > 0) {
                const visSet = new Set(clean.visibleColumns);
                columnsFeature.actions.setHiddenByUser(
                  resolvedFeatures.readableFields.filter((k) => !visSet.has(k))
                );
              }
              if (clean.density) densityFeature.actions.setDensity(clean.density);
              if (clean.pageSize) paginationFeature.actions.setPageSize(clean.pageSize);
              if (clean.filters) skFilters.replaceAllValues(clean.filters);
              if (clean.sorters) sortingFeature.actions.setSorters(clean.sorters);
              setOpenMenu(null);
            });
          }}
          onDeleteView={savedViewsFeature.actions.deleteView}
          isAr={isAr}
        />

        <SkExportButtons
          enabled={exportFeature.enabled}
          formats={exportFeature.state.formats}
          isExporting={exportFeature.state.isExporting}
          exportedRows={exportFeature.state.exportedRows}
          maxRows={exportFeature.state.maxRows}
          retryAfterSeconds={exportFeature.state.retryAfterSeconds}
          error={exportFeature.state.error}
          disabled={displayedRows.length === 0}
          onStartExport={(fmt) => void exportFeature.actions.startExport(fmt)}
          onCancelExport={exportFeature.actions.cancelExport}
          isAr={isAr}
        />
      </div>

      {primaryActions && !columnsFeature.state.isCompact && (
        <div className="flex items-center gap-2 shrink-0">{primaryActions}</div>
      )}
    </div>
  ) : undefined;

  const showTopBar =
    searchFeature.enabled ||
    activeFilterChips.length > 0 ||
    (bulkFeature.enabled &&
      (selectionFeature.state.selectedKeys.length > 0 || Boolean(bulkFeature.state.lastSummary)));

  const topBarNode = showTopBar ? (
    <div className="px-2 py-1.5 sm:px-3 sm:py-2 border-b border-slate-200 bg-white space-y-2 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <SkSearchInput
          enabled={searchFeature.enabled}
          value={searchFeature.state.query}
          onChange={searchFeature.actions.setQuery}
          onClear={searchFeature.actions.clearQuery}
          maxLength={table.resourceDefinition?.limits?.maxQChars ?? 100}
          isAr={isAr}
        />

        <SkBulkActionsBar
          enabled={bulkFeature.enabled}
          selectedCount={selectionFeature.state.selectedKeys.length}
          canDelete={resolvedFeatures.rowActions.delete || isLocalMode}
          canBulkEdit={bulkEditFeature.enabled}
          exportFormats={resolvedFeatures.allowedExportFormats}
          confirmBulkDelete={bulkFeature.state.confirmBulkDelete}
          isDeleting={bulkFeature.state.isDeleting}
          retryAfterSeconds={bulkFeature.state.retryAfterSeconds}
          lastSummary={bulkFeature.state.lastSummary}
          onOpenBulkEdit={bulkEditFeature.actions.open}
          onExportSelected={(fmt) =>
            void exportFeature.actions.startExport(fmt, selectionFeature.state.selectedRows)
          }
          onRequestDelete={bulkFeature.actions.requestBulkDelete}
          onConfirmDelete={() => void bulkFeature.actions.confirmBulkDeleteAction()}
          onCancelDelete={bulkFeature.actions.cancelBulkDelete}
          onClearSelection={() => {
            selectionFeature.actions.clearSelection();
            bulkFeature.actions.cancelBulkDelete();
          }}
          onClearSummary={bulkFeature.actions.clearSummary}
          isAr={isAr}
        />
      </div>

      <SkFilterChips
        enabled={activeFilterChips.length > 0}
        chips={activeFilterChips}
        onClearAll={() => {
          searchFeature.actions.clearQuery();
          skFilters.clearAllFilters();
        }}
        isAr={isAr}
      />
    </div>
  ) : undefined;

  const renderRowActions = rowActionsFeature.enabled
    ? (row: TData) => {
        const idKey = String(rowKey(row));
        return (
          <SkRowActionsMenu
            enabled={rowActionsFeature.enabled}
            allowedActions={rowActionsFeature.state.allowedActions}
            isOpen={rowActionsFeature.state.openRowKey === idKey}
            isConfirmingDelete={rowActionsFeature.state.confirmDeleteKey === idKey}
            retryAfterSeconds={rowActionsFeature.state.retryAfterSeconds}
            isAr={isAr}
            onToggleOpen={() => {
              rowActionsFeature.actions.setOpenRowKey((prev) => (prev === idKey ? null : idKey));
              rowActionsFeature.actions.setConfirmDeleteKey(null);
            }}
            onShow={() => rowActionsFeature.actions.openShow(row)}
            onEdit={() => rowActionsFeature.actions.openEdit(row)}
            onRequestDelete={() => rowActionsFeature.actions.setConfirmDeleteKey(idKey)}
            onConfirmDelete={() => void rowActionsFeature.actions.deleteRow(row)}
            onCancelDelete={() => rowActionsFeature.actions.setConfirmDeleteKey(null)}
          />
        );
      }
    : undefined;

  const mobileBottomBarNode =
    columnsFeature.state.isCompact && primaryActions ? (
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="text-xs text-slate-600 tabular-nums">
          {paginationFeature.state.totalIncluded
            ? isAr
              ? `${totalCount} سجل`
              : `${totalCount} items`
            : isAr
            ? `صفحة ${paginationFeature.state.currentPage}`
            : `Page ${paginationFeature.state.currentPage}`}
        </span>
        <div className="flex items-center gap-2">{primaryActions}</div>
      </div>
    ) : undefined;

  const isLoading = externalLoading ?? (!isLocalMode && tableQuery.isLoading);
  const rawError = externalError ?? (!isLocalMode ? tableQuery.error?.message : null) ?? null;
  const effectiveError =
    rawError && listErrorRetryAfter
      ? `${rawError} (${isAr ? `أعد المحاولة بعد ${listErrorRetryAfter}ث` : `Retry in ${listErrorRetryAfter}s`})`
      : rawError;

  const effectiveRetry =
    onRetry ??
    (!isLocalMode ? () => void tableQuery.refetch() : undefined);

  const footerNode = paginationFeature.enabled ? (
    <SkPagination
      enabled={paginationFeature.enabled}
      currentPage={paginationFeature.state.currentPage}
      pageSize={paginationFeature.state.pageSize}
      total={paginationFeature.state.total}
      totalIncluded={paginationFeature.state.totalIncluded}
      hasNext={paginationFeature.state.hasNext}
      cachedPages={paginationFeature.state.cachedPages}
      pageSizeOptions={pageSizeOptions.filter(
        (n) => n <= (table.resourceDefinition?.limits?.maxPerPage ?? 200)
      )}
      onPageChange={paginationFeature.actions.setCurrentPage}
      onPageSizeChange={paginationFeature.actions.setPageSize}
      isAr={isAr}
    />
  ) : undefined;

  const showRowId = rowActionsFeature.state.showRecord
    ? rowKey(rowActionsFeature.state.showRecord)
    : null;

  return (
    <>
      <SkResponsiveTable<TData>
        columns={columnsFeature.state.orderedColumns}
        data={displayedRows}
        rowKey={rowKey}
        mode={mode}
        density={densityFeature.state.density}
        containerRef={containerRef}
        containerWidth={containerWidth}
        visibleColumns={columnsFeature.state.visibleColumns}
        hiddenColumns={columnsFeature.state.hiddenColumns}
        breakpoints={breakpoints}
        skFilters={resolvedFeatures.features.filters.enabled ? skFilters : undefined}
        sorters={sortingFeature.state.sorters}
        onSort={sortingFeature.enabled ? sortingFeature.actions.toggleSort : undefined}
        expandedRows={expandedRows}
        onToggleRow={toggleRowExpanded}
        selectionMode={resolvedFeatures.selectionMode}
        selectedRowKeys={selectionFeature.state.selectedKeys}
        onToggleRowSelection={selectionFeature.actions.toggleRow}
        onToggleSelectAll={selectionFeature.actions.toggleAll}
        renderRowActions={renderRowActions}
        toolbar={toolbarNode}
        topBar={topBarNode}
        mobileBottomBar={mobileBottomBarNode}
        loading={isLoading}
        error={effectiveError}
        onRetry={effectiveRetry}
        emptyMessage={emptyMessage}
        footer={footerNode}
        edgeToEdgeMobile={edgeToEdgeMobile}
        isAr={isAr}
      />

      {rowActionsFeature.state.showRecord && (
        <SkRowShowModal<TData>
          resource={isLocalMode ? undefined : resource}
          row={rowActionsFeature.state.showRecord}
          rowId={showRowId}
          columns={columnsFeature.state.readableColumns}
          resourceDefinition={table.resourceDefinition}
          isAr={isAr}
          onClose={rowActionsFeature.actions.closeShow}
        />
      )}

      <SkRowEditModal<TData>
        enabled={rowActionsFeature.enabled && resolvedFeatures.rowActions.edit}
        record={rowActionsFeature.state.editRecord}
        columns={columnsFeature.state.readableColumns}
        resourceDefinition={table.resourceDefinition}
        isSubmitting={rowActionsFeature.state.isMutating}
        fieldErrors={rowActionsFeature.state.fieldErrors}
        formError={rowActionsFeature.state.formError}
        retryAfterSeconds={rowActionsFeature.state.retryAfterSeconds}
        onSubmit={(values) => void rowActionsFeature.actions.submitEdit(values)}
        onClose={rowActionsFeature.actions.closeEdit}
        isAr={isAr}
      />

      <SkCreateModal<TData>
        enabled={createFeature.enabled}
        isOpen={createFeature.state.isOpen}
        columns={columnsFeature.state.readableColumns}
        resourceDefinition={table.resourceDefinition}
        isSubmitting={createFeature.state.isCreating}
        fieldErrors={createFeature.state.fieldErrors}
        formError={createFeature.state.formError}
        retryAfterSeconds={createFeature.state.retryAfterSeconds}
        onSubmit={(values) => void createFeature.actions.submitCreate(values)}
        onClose={createFeature.actions.close}
        isAr={isAr}
      />

      <SkImportWizard
        enabled={importFeature.enabled}
        state={importFeature.state}
        actions={importFeature.actions}
        isAr={isAr}
      />

      <SkBulkEditModal
        enabled={bulkEditFeature.enabled}
        state={bulkEditFeature.state}
        actions={bulkEditFeature.actions}
        resourceDefinition={table.resourceDefinition}
        isAr={isAr}
      />
    </>
  );
}
