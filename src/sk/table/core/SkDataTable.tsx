/** Contract-compliant, permission-aware SkDataTable shell composing modular sk/table features. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslate, type BaseRecord, type CrudSort } from "@refinedev/core";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Columns3,
  Database,
  Download,
  Filter,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  SkAiPromptForm,
  SkAiResponseWizard,
  skMergeAiTasks,
  type SkAiTaskDef,
} from "../../ai-assist";
import { SkBulkActionsBar } from "../features/bulk";
import { SkCreateModal } from "../features/create";
import type { SkExportFilePayload } from "../features/export";
import { SkFilterChips } from "../features/filters";
import { SkPagination } from "../features/pagination";
import { SkRowActionsMenu, SkRowEditModal } from "../features/rowActions";
import { SkSearchInput } from "../features/search";
import { SkImportWizard } from "../import";
import { SkBulkEditModal } from "../bulkEdit";
import { SkToolbar, type SkToolbarActionItem } from "../toolbar";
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
  SkToolbarConfig,
} from "./types";

export interface SkDataTableProps<TData extends BaseRecord = BaseRecord> {
  columns: SkResponsiveColumn<TData>[];
  data?: TData[];
  resource?: string;
  rowKey?: (row: TData) => string | number;
  mode?: SkResponsiveTableMode;
  features?: SkDataTableFeatures;
  toolbar?: SkToolbarConfig;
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
  labels?: {
    create?: string;
  };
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
  toolbar,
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
  labels,
  isAr = true,
}: SkDataTableProps<TData>) {
  const t = useTranslate();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [aiDialogMode, setAiDialogMode] = useState<"closed" | "prompt" | "response">("closed");
  const [aiActiveTask, setAiActiveTask] = useState<SkAiTaskDef<TData> | null>(null);
  const [viewDraftName, setViewDraftName] = useState("");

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

  const aiTasks = useMemo(
    () => skMergeAiTasks(table.resourceDefinition?.ai_tasks) as SkAiTaskDef<TData>[],
    [table.resourceDefinition?.ai_tasks]
  );
  const aiAssistEnabled =
    resolvedFeatures.features.aiAssist.enabled && aiTasks.length > 0 && displayedRows.length > 0;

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

  const isNarrowWidth = containerWidth > 0 && containerWidth <= 640;

  const toolbarActions = useMemo<SkToolbarActionItem[]>(() => {
    const hiddenColsCount = columnsFeature.state.hiddenByUser.length;
    const densityChanged = densityFeature.state.density !== "normal";
    const hasActiveSavedView = Boolean(savedViewsFeature.state.activeViewId);
    const viewActiveCount =
      (hiddenColsCount > 0 ? 1 : 0) + (densityChanged ? 1 : 0) + (hasActiveSavedView ? 1 : 0);

    const exportDisabled = displayedRows.length === 0 || exportFeature.state.retryAfterSeconds > 0;
    const exportDisabledReason =
      exportFeature.state.retryAfterSeconds > 0
        ? t("sk.toolbar.disabledRateLimit", undefined, isAr ? "الرجاء الانتظار قبل إعادة المحاولة" : "Please wait before retrying")
        : displayedRows.length === 0
        ? t("sk.toolbar.disabledNoRows", undefined, isAr ? "لا توجد سجلات متاحة للتنفيذ" : "No rows available")
        : undefined;

    const dataItems: SkToolbarActionItem[] = [
      {
        id: "import",
        label: t("sk.import.button", undefined, isAr ? "استيراد" : "Import"),
        icon: <Upload className="w-3.5 h-3.5 text-sky-600" />,
        priority: "secondary",
        visible: importFeature.enabled,
        onSelect: importFeature.actions.open,
      },
      ...exportFeature.state.formats.map<SkToolbarActionItem>((fmt) => ({
        id: `export-${fmt}`,
        label:
          fmt === "csv"
            ? t("sk.toolbar.exportCsv", undefined, isAr ? "تصدير CSV" : "Export CSV")
            : t("sk.toolbar.exportXlsx", undefined, isAr ? "تصدير XLSX" : "Export XLSX"),
        icon: <Download className="w-3.5 h-3.5 text-emerald-600" />,
        priority: "secondary",
        visible: exportFeature.enabled,
        disabled: exportDisabled,
        disabledReason: exportDisabledReason,
        onSelect: () => void exportFeature.actions.startExport(fmt),
      })),
      {
        id: "ai-assist",
        label: t("sk.aiAssist.button", undefined, isAr ? "الاستعانة بالذكاء الاصطناعي" : "AI Assist"),
        icon: <Sparkles className="w-3.5 h-3.5 text-violet-600" />,
        priority: "secondary",
        visible: aiAssistEnabled,
        onSelect: () => setAiDialogMode("prompt"),
      },
    ];

    const orderedColMap = new Map(columnsFeature.state.readableColumns.map((c) => [c.key, c]));
    const hiddenSet = new Set(columnsFeature.state.hiddenByUser);

    const viewItems: SkToolbarActionItem[] = [
      {
        id: "columns",
        label: t("sk.toolbar.columns", undefined, isAr ? "الأعمدة" : "Columns"),
        icon: <Columns3 className="w-3.5 h-3.5 text-sky-600" />,
        priority: "secondary",
        visible: columnsFeature.enabled,
        activeCount: hiddenColsCount,
        renderPanel: () => (
          <div className="space-y-2 p-1 sk-text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
              <span className="font-semibold">
                {t("sk.toolbar.columns", undefined, isAr ? "الأعمدة" : "Columns")}
              </span>
              <button
                type="button"
                onClick={() => {
                  columnsFeature.actions.resetColumns();
                  savedViewsFeature.actions.setActiveViewId(null);
                }}
                className="sk-inline-btn sk-focus-ring inline-flex items-center gap-1 sk-text-xs text-sky-600 hover:text-sky-700"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? "استعادة" : "Reset"}</span>
              </button>
            </div>
            <div className="space-y-1 max-h-52 overflow-y-auto">
              {columnsFeature.state.columnOrder.map((key, idx) => {
                const col = orderedColMap.get(key);
                if (!col) return null;
                const isVisible = !hiddenSet.has(key);
                const disableHide = isVisible && columnsFeature.state.orderedColumnKeys.length <= 1;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 px-1 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={isVisible}
                        disabled={disableHide}
                        onChange={() => {
                          columnsFeature.actions.toggleVisibility(key);
                          savedViewsFeature.actions.setActiveViewId(null);
                        }}
                        className="rounded border-slate-300 text-sky-600 focus:ring-0"
                      />
                      <span className="truncate">{col.header}</span>
                    </label>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          columnsFeature.actions.moveColumn(key, "up");
                          savedViewsFeature.actions.setActiveViewId(null);
                        }}
                        aria-label={isAr ? "تحريك للأعلى" : "Move up"}
                        className="sk-inline-btn p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === columnsFeature.state.columnOrder.length - 1}
                        onClick={() => {
                          columnsFeature.actions.moveColumn(key, "down");
                          savedViewsFeature.actions.setActiveViewId(null);
                        }}
                        aria-label={isAr ? "تحريك للأسفل" : "Move down"}
                        className="sk-inline-btn p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ),
      },
      {
        id: "density",
        label: t("sk.toolbar.density", undefined, isAr ? "الكثافة" : "Density"),
        icon: <Rows3 className="w-3.5 h-3.5 text-slate-600" />,
        priority: "secondary",
        visible: densityFeature.enabled,
        active: densityChanged,
        renderPanel: ({ close }) => (
          <div className="space-y-1 p-1 sk-text-xs">
            {(
              [
                { value: "compact", ar: "مضغوط", en: "Compact" },
                { value: "normal", ar: "عادي", en: "Normal" },
                { value: "comfortable", ar: "مريح", en: "Comfortable" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  densityFeature.actions.setDensity(opt.value);
                  savedViewsFeature.actions.setActiveViewId(null);
                  close();
                }}
                className={`w-full text-start px-2.5 py-1.5 rounded-md font-medium ${
                  densityFeature.state.density === opt.value
                    ? "bg-sky-600 text-white"
                    : "hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>
        ),
      },
      {
        id: "savedViews",
        label: t("sk.toolbar.savedViews", undefined, isAr ? "العروض المحفوظة" : "Saved Views"),
        icon: <Bookmark className="w-3.5 h-3.5 text-amber-600" />,
        priority: "secondary",
        visible: savedViewsFeature.enabled,
        active: hasActiveSavedView,
        renderPanel: ({ close }) => (
          <div className="space-y-2 p-1 sk-text-xs">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={viewDraftName}
                onChange={(e) => setViewDraftName(e.target.value)}
                placeholder={isAr ? "اسم العرض..." : "View name..."}
                className="flex-1 min-w-0 px-2 py-1 border border-slate-200 rounded bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = viewDraftName.trim();
                  if (!trimmed) return;
                  savedViewsFeature.actions.saveView(trimmed, {
                    visibleColumns: columnsFeature.state.orderedColumnKeys,
                    columnOrder: columnsFeature.state.columnOrder,
                    density: densityFeature.state.density,
                    pageSize: paginationFeature.state.pageSize,
                    filters: { ...skFilters.values },
                    sorters: sortingFeature.state.sorters,
                  });
                  setViewDraftName("");
                }}
                className="sk-inline-btn px-2 py-1 rounded bg-sky-600 text-white font-medium shrink-0"
              >
                {isAr ? "حفظ" : "Save"}
              </button>
            </div>
            <div className="space-y-1 max-h-44 overflow-y-auto">
              {savedViewsFeature.state.views.length === 0 ? (
                <p className="sk-text-xs text-slate-400 text-center py-2">
                  {isAr ? "لا توجد عروض محفوظة" : "No saved views"}
                </p>
              ) : (
                savedViewsFeature.state.views.map((view) => (
                  <div
                    key={view.id}
                    className={`flex items-center justify-between gap-1 px-2 py-1 rounded ${
                      view.id === savedViewsFeature.state.activeViewId
                        ? "bg-sky-50 text-sky-900"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        savedViewsFeature.actions.applyView(view, (clean) => {
                          if (clean.columnOrder && clean.columnOrder.length > 0) {
                            const readableSet = new Set(resolvedFeatures.readableFields);
                            const valid = clean.columnOrder.filter((k) => readableSet.has(k));
                            const missing = resolvedFeatures.readableFields.filter(
                              (k) => !valid.includes(k)
                            );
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
                        });
                        close();
                      }}
                      className="sk-inline-btn flex-1 text-start truncate font-medium"
                    >
                      {view.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => savedViewsFeature.actions.deleteView(view.id)}
                      aria-label={isAr ? "حذف العرض" : "Delete view"}
                      className="sk-inline-btn p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ),
      },
    ];

    const list: SkToolbarActionItem[] = [
      {
        id: "create",
        label:
          labels?.create ??
          t("sk.create.button", undefined, isAr ? "إنشاء سجل" : "Create"),
        icon: <Plus className="w-3.5 h-3.5" />,
        priority: "primary",
        tone: "primary",
        visible: createFeature.enabled,
        estimatedWidth: 112,
        onSelect: createFeature.actions.open,
      },
      {
        id: "search",
        label: isAr ? "بحث" : "Search",
        icon: <Search className="w-3.5 h-3.5" />,
        priority: "primary",
        visible: searchFeature.enabled,
        active: Boolean(searchFeature.state.debouncedQuery),
        estimatedWidth: 220,
        renderInline: ({ tier }) => (
          <SkSearchInput
            enabled={searchFeature.enabled}
            value={searchFeature.state.query}
            onChange={searchFeature.actions.setQuery}
            onClear={searchFeature.actions.clearQuery}
            maxLength={table.resourceDefinition?.limits?.maxQChars ?? 100}
            compact={tier === "narrow"}
            isAr={isAr}
          />
        ),
      },
      {
        id: "filter",
        label: t("sk.toolbar.filters", undefined, isAr ? "تصفية" : "Filters"),
        icon: <Filter className="w-3.5 h-3.5" />,
        priority: "primary",
        visible: resolvedFeatures.features.filters.enabled && isNarrowWidth,
        active: skFilters.activeCount > 0,
        activeCount: skFilters.activeCount,
        estimatedWidth: 92,
        onSelect: () => setFilterSheetOpen(true),
      },
      {
        id: "data",
        label: t("sk.toolbar.dataGroup", undefined, isAr ? "البيانات" : "Data"),
        icon: <Database className="w-3.5 h-3.5 text-sky-600" />,
        priority: "secondary",
        group: "data",
        items: dataItems,
        estimatedWidth: 108,
      },
      {
        id: "view",
        label: t("sk.toolbar.viewGroup", undefined, isAr ? "العرض" : "View"),
        icon: <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />,
        priority: "secondary",
        group: "view",
        activeCount: viewActiveCount,
        items: viewItems,
        estimatedWidth: 108,
      },
      {
        id: "custom-primary",
        label: isAr ? "إجراء سريع" : "Quick Action",
        priority: "secondary",
        group: "end",
        visible: Boolean(primaryActions),
        estimatedWidth: 120,
        renderInline: () => primaryActions,
      },
    ];

    return list;
  }, [
    columnsFeature.actions,
    columnsFeature.enabled,
    columnsFeature.state.columnOrder,
    columnsFeature.state.hiddenByUser,
    columnsFeature.state.orderedColumnKeys,
    columnsFeature.state.readableColumns,
    aiAssistEnabled,
    createFeature.actions.open,
    createFeature.enabled,
    densityFeature.actions,
    densityFeature.enabled,
    densityFeature.state.density,
    displayedRows.length,
    exportFeature.actions,
    exportFeature.enabled,
    exportFeature.state.formats,
    exportFeature.state.retryAfterSeconds,
    importFeature.actions.open,
    importFeature.enabled,
    isAr,
    isNarrowWidth,
    labels?.create,
    paginationFeature.actions,
    paginationFeature.state.pageSize,
    primaryActions,
    resolvedFeatures.features.filters.enabled,
    resolvedFeatures.readableFields,
    savedViewsFeature.actions,
    savedViewsFeature.enabled,
    savedViewsFeature.state.activeViewId,
    savedViewsFeature.state.views,
    searchFeature.actions.clearQuery,
    searchFeature.actions.setQuery,
    searchFeature.enabled,
    searchFeature.state.debouncedQuery,
    searchFeature.state.query,
    skFilters,
    sortingFeature.actions,
    sortingFeature.state.sorters,
    t,
    table.resourceDefinition?.limits?.maxQChars,
    viewDraftName,
  ]);

  const toolbarNode = (
    <SkToolbar
      actions={toolbarActions}
      containerWidth={containerWidth}
      config={toolbar}
      isAr={isAr}
    />
  );

  const showTopBar =
    activeFilterChips.length > 0 ||
    (bulkFeature.enabled &&
      (selectionFeature.state.selectedKeys.length > 0 || Boolean(bulkFeature.state.lastSummary)));

  const topBarNode = showTopBar ? (
    <div className="px-2 py-1.5 sm:px-3 sm:py-2 border-b border-slate-200 bg-white space-y-2 min-w-0 max-w-full">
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
        compact={isNarrowWidth}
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
        filterOpen={filterSheetOpen}
        onFilterOpenChange={setFilterSheetOpen}
        hideCompactFilterTrigger={isNarrowWidth}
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

      {aiAssistEnabled && (
        <SkAiPromptForm<TData>
          isOpen={aiDialogMode === "prompt"}
          tasks={aiTasks}
          selectedTaskId={aiActiveTask?.id}
          onSelectTaskId={(id) => setAiActiveTask(aiTasks.find((t) => t.id === id) ?? null)}
          visibleRows={displayedRows}
          selectedRows={selectionFeature.state.selectedRows}
          columns={columnsFeature.state.readableColumns}
          resourceDefinition={table.resourceDefinition}
          isAr={isAr}
          onClose={() => setAiDialogMode("closed")}
          onProceedToPaste={(task) => {
            setAiActiveTask(task);
            setAiDialogMode("response");
          }}
        />
      )}

      {aiAssistEnabled && (aiActiveTask ?? aiTasks[0]) && (
        <SkAiResponseWizard<TData>
          isOpen={aiDialogMode === "response"}
          task={aiActiveTask ?? aiTasks[0]}
          existingRows={displayedRows}
          columns={columnsFeature.state.readableColumns}
          resource={isLocalMode ? undefined : resource}
          apiUrl={apiUrl}
          getHeaders={getHeaders}
          resourceDefinition={table.resourceDefinition}
          allowedWritableFields={resolvedFeatures.writableFields}
          canCreate={isLocalMode || resolvedFeatures.features.create.enabled || Boolean(resolvedFeatures.importAccess?.canCreate)}
          canUpdate={isLocalMode || resolvedFeatures.features.aiAssist.enabled}
          isAr={isAr}
          onApplied={() => {
            if (!isLocalMode) void tableQuery.refetch();
          }}
          onBackToPrompt={() => setAiDialogMode("prompt")}
          onClose={() => setAiDialogMode("closed")}
        />
      )}
    </>
  );
}
