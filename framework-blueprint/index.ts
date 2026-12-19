/**
 * فهرس واجهة الإضافة العامة (Public Framework Entry Point / Blueprint Barrel)
 *
 * هذا الملف يعكس نقطة التصدير العامة الحقيقية لإضافة `sk` (`src/sk`) حتى يقرأه
 * المطور وأدوات الذكاء الاصطناعي لمعرفة التوابع والمكوّنات الجاهزة دون الغوص في الكود الداخلي.
 * ملاحظة: إذا كان طلب المستخدم خارج استطاعة هذه الإضافة، لا تعدّل ملفات `src/sk/`
 * وأظهر ملاحظة واضحة للمستخدم بذلك.
 */

export {
  // table core
  SkDataTable,
  skUseTable,
  SkResponsiveTable,
  SkRowShowModal,

  // providers / access
  skCreateDataProvider,
  skCreateAccessControlProvider,
  skUseAccess,
  skCan,
  skResolvePermissionName,
  skResolveFeatures,
  skUseResourceDefinition,

  // toolbar
  SkToolbar,
  SkActionGroup,
  SkOverflowMenu,
  skUseToolbarActions,
  skComputeToolbarActions,

  // features
  skUseSorting,
  skUseFilters,
  skFilterSchemaFromResourceDefinition,
  SkColumnFilterRow,
  SkCompactFilterPanel,
  SkFilterChips,
  skUseSearch,
  SkSearchInput,
  skUsePagination,
  SkPagination,
  skUseSelection,
  skUseColumns,
  SkColumnPicker,
  skUseDensity,
  SkDensitySwitcher,
  skUseSavedViews,
  SkSavedViewsMenu,
  skUsePersistence,
  skLocalStorageAdapter,
  skUseExport,
  skExportRows,
  SkExportButtons,
  skUseRowActions,
  SkRowActionsMenu,
  SkRowEditModal,
  skUseBulkActions,
  SkBulkActionsBar,
  skUseCreateRecord,
  SkCreateButton,
  SkCreateModal,

  // import / bulkEdit
  skUseImport,
  SkImportButton,
  SkImportWizard,
  skUseBulkEdit,
  SkBulkEditModal,

  // typography
  skUseFontScale,
  SkFontScaleControl,
  SK_FONT_SCALE_OPTIONS,

  // media components
  SkFileField,
  SkImageField,
  SkBarcodeField,
  SkAudioField,
  SkVideoField,
  SkSignatureField,
  SkScanButton,
  SkMediaCell,
  SkMediaPreview,
  SkUploadProgressBar,
  SkCameraSheet,
  SkMediaErrorBanner,

  // media registry / adapters
  skRegisterMediaField,
  skGetMediaFieldComponent,
  skHasMediaField,
  skDetectMediaCapabilities,
  skGetMediaAdapter,

  // media hooks / targets
  skUseMediaPermissions,
  skUseMediaRecorder,
  skUseBarcodeScanner,
  skUseUpload,
  skUseScanTarget,
  skUseTableScanBinding,
  skResolveScanTarget,
  skSanitizeScannedValue,
} from "../src/sk";

export type {
  // table core & access types
  SkDataTableProps,
  SkDataTableFeatures,
  SkResponsiveColumn,
  SkResourceDefinition,
  SkEffectiveAccess,
  SkResolvedFeaturesResult,

  // media, scan & storage types
  SkMediaValue,
  SkMediaError,
  SkMediaFieldType,
  SkMediaFieldOptions,
  SkMediaStorageProvider,
  SkMediaStorageConfig,
  SkScanTargetType,
  SkScanMode,
  SkScanOnMatch,
  SkScanOnNoMatch,
  SkScanConfig,
  SkScanTargetConfig,
} from "../src/sk";
