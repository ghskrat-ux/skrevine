/**
 * فهرس واجهة الإضافة العامة (Public Framework Entry Point / Blueprint Barrel)
 *
 * هذا الملف يعكس نقطة التصدير العامة الحقيقية لإضافة `sk` (`src/sk`) حتى يقرأه
 * المطور وأدوات الذكاء الاصطناعي لمعرفة التوابع والمكوّنات الجاهزة دون الغوص في الكود الداخلي.
 * ملاحظة: إذا كان طلب المستخدم خارج استطاعة هذه الإضافة، لا تعدّل ملفات `src/sk/`
 * وأظهر ملاحظة واضحة للمستخدم بذلك.
 */

export {
  SkDataTable,
  skUseTable,
  SkResponsiveTable,
  SkRowShowModal,
  skCreateDataProvider,
  skCreateAccessControlProvider,
  skUseAccess,
  skCan,
  skResolveFeatures,
  skUseResourceDefinition,
  skUseSorting,
  skUseFilters,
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
  SkExportButtons,
  skUseRowActions,
  SkRowActionsMenu,
  SkRowEditModal,
  skUseBulkActions,
  SkBulkActionsBar,
  skUseCreateRecord,
  SkCreateButton,
  SkCreateModal,
  skUseImport,
  SkImportButton,
  SkImportWizard,
  skUseBulkEdit,
  SkBulkEditModal,
} from "../src/sk";

export type {
  SkDataTableProps,
  SkDataTableFeatures,
  SkResponsiveColumn,
  SkResourceDefinition,
  SkEffectiveAccess,
  SkResolvedFeaturesResult,
} from "../src/sk";
