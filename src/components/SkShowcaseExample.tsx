/**
 * SkShowcaseExample — a comprehensive single-file reference for the public `sk` API.
 *
 * Covers, using imports from "../sk" only (no internal files):
 *  1) Typography:    skUseFontScale + SkFontScaleControl + SK_FONT_SCALE_OPTIONS
 *  2) Access:        local SkEffectiveAccess roles + permissionMap + skCan + skResolveFeatures
 *  3) Full table:    SkDataTable in local mode with every feature, every cellType,
 *                    progressive toolbar config, column filters with scan, persistence
 *  4) Standalone:    skUseSearch/SkSearchInput (+scan), skUseFilters/SkColumnFilterRow/
 *                    SkCompactFilterPanel/SkFilterChips, skUseSorting, skUsePagination/
 *                    SkPagination, skUseDensity/SkDensitySwitcher
 *  5) Media form:    SkFileField, SkImageField, SkBarcodeField, SkAudioField, SkVideoField,
 *                    SkSignatureField, SkScanButton, SkMediaPreview, SkMediaCell,
 *                    SkMediaErrorBanner, skDetectMediaCapabilities
 *
 * Everything runs locally (data mode + storage.provider = "inline"), no server needed.
 */
import React, { useMemo, useRef, useState } from "react";
import type { CrudSort } from "@refinedev/core";
import { platformShareFile, platformStorageAdapter } from "../platform";
import {
  // table + access
  SkDataTable,
  skCan,
  skResolveFeatures,
  // standalone feature hooks + UI
  skUseSearch,
  SkSearchInput,
  skUseFilters,
  SkColumnFilterRow,
  SkCompactFilterPanel,
  SkFilterChips,
  skUseSorting,
  skUsePagination,
  SkPagination,
  skUseDensity,
  SkDensitySwitcher,
  // typography
  skUseFontScale,
  SkFontScaleControl,
  SK_FONT_SCALE_OPTIONS,
  // media
  SkFileField,
  SkImageField,
  SkBarcodeField,
  SkAudioField,
  SkVideoField,
  SkSignatureField,
  SkScanButton,
  SkMediaPreview,
  SkMediaCell,
  SkMediaErrorBanner,
  skDetectMediaCapabilities,
  skIsMediaValue,
  // types
  type SkEffectiveAccess,
  type SkFeatureKey,
  type SkFiltersSchema,
  type SkMediaError,
  type SkMediaFieldType,
  type SkMediaFieldValue,
  type SkMediaStorageConfig,
  type SkPermissionMap,
  type SkResolvedFeaturesResult,
  type SkResourceDefinition,
  type SkResponsiveColumn,
  type SkResponsiveTableMode,
  type SkScanResolveResult,
} from "../sk";

/* ------------------------------------------------------------------ */
/* 1. Sample data: workshop parts inventory (all supported cell types) */
/* ------------------------------------------------------------------ */

interface PartRow {
  [key: string]: unknown;
  id: number;
  photo: { url: string; name: string; mime: string; size: number; width?: number; height?: number } | null;
  name: string;
  sku: string;
  brand: string;
  price: number;
  qty: number;
  status: "active" | "low" | "archived";
  oem: boolean;
  updatedAt: string;
  catalogUrl: string;
  datasheet: { url: string; name: string; mime: string; size: number } | null;
  voiceNote: { url: string; name: string; mime: string; size: number; duration?: number } | null;
  clip: { url: string; name: string; mime: string; size: number; duration?: number } | null;
  signature: { url: string; name: string; mime: string; size: number } | null;
  costPrice: number;
}

const SAMPLE_AUDIO = "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3";
const SAMPLE_VIDEO = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

const img = (seed: string) => ({
  url: `https://picsum.photos/seed/${seed}/160/160`,
  name: `${seed}.jpg`,
  mime: "image/jpeg",
  size: 24576,
  width: 160,
  height: 160,
});

const INITIAL_PARTS: PartRow[] = [
  {
    id: 1, photo: img("oilfilter"), name: "فلتر زيت", sku: "8000000000017", brand: "MANN",
    price: 12.5, qty: 40, status: "active", oem: false, updatedAt: "2026-12-01",
    catalogUrl: "https://www.mann-filter.com",
    datasheet: { url: "https://example.com/oil-filter.pdf", name: "oil-filter.pdf", mime: "application/pdf", size: 182000 },
    voiceNote: { url: SAMPLE_AUDIO, name: "note-1.mp3", mime: "audio/mpeg", size: 40000, duration: 3 },
    clip: null, signature: null, costPrice: 8.1,
  },
  {
    id: 2, photo: img("brakepad"), name: "فحمات فرامل أمامية", sku: "8000000000024", brand: "Brembo",
    price: 48, qty: 4, status: "low", oem: true, updatedAt: "2026-12-04",
    catalogUrl: "https://www.brembo.com",
    datasheet: null,
    voiceNote: null,
    clip: { url: SAMPLE_VIDEO, name: "pads.mp4", mime: "video/mp4", size: 1100000, duration: 5 },
    signature: { url: "https://picsum.photos/seed/sign2/240/80", name: "sign.png", mime: "image/png", size: 4000 },
    costPrice: 31,
  },
  {
    id: 3, photo: img("sparkplug"), name: "بواجي إيريديوم", sku: "8000000000031", brand: "NGK",
    price: 9.75, qty: 120, status: "active", oem: true, updatedAt: "2026-12-08",
    catalogUrl: "https://www.ngk.com",
    datasheet: null, voiceNote: null, clip: null, signature: null, costPrice: 5.2,
  },
  {
    id: 4, photo: img("radiator"), name: "رديتر تبريد", sku: "8000000000048", brand: "Denso",
    price: 210, qty: 0, status: "archived", oem: false, updatedAt: "2026-11-20",
    catalogUrl: "https://www.denso.com",
    datasheet: { url: "https://example.com/radiator.pdf", name: "radiator.pdf", mime: "application/pdf", size: 420000 },
    voiceNote: null, clip: null, signature: null, costPrice: 150,
  },
  {
    id: 5, photo: img("thermostat"), name: "ثرموستات", sku: "8000000000055", brand: "Gates",
    price: 22, qty: 3, status: "low", oem: false, updatedAt: "2026-12-10",
    catalogUrl: "https://www.gates.com",
    datasheet: null, voiceNote: null, clip: null, signature: null, costPrice: 14,
  },
  {
    id: 6, photo: img("acbelt"), name: "سير مكيف", sku: "8000000000062", brand: "Continental",
    price: 18.4, qty: 25, status: "active", oem: true, updatedAt: "2026-12-12",
    catalogUrl: "https://www.continental.com",
    datasheet: null, voiceNote: null, clip: null, signature: null, costPrice: 11,
  },
];

/* --------------------------------------------------------- */
/* 2. Local resource definition (what /resources/:resource    */
/*    would normally return) + local roles (/auth/me shape)   */
/* --------------------------------------------------------- */

const INLINE_STORAGE: SkMediaStorageConfig = { provider: "inline" };

const PARTS_DEFINITION: SkResourceDefinition = {
  resource: "parts",
  primaryKey: "id",
  limits: { maxPerPage: 100, defaultPerPage: 5, maxSort: 2, maxFilterConditions: 6, maxQChars: 80, maxBatchOps: 100 },
  sensitiveFields: ["costPrice"],
  fields: {
    id: { name: "id", type: "int", label: "المعرف", labelEn: "ID", read: true, write: false, sortable: true },
    photo: { name: "photo", type: "image", label: "الصورة", labelEn: "Photo", read: true, write: true, accept: "image/*", maxSizeMB: 5, storage: INLINE_STORAGE },
    name: { name: "name", type: "string", label: "اسم القطعة", labelEn: "Part", read: true, write: true, required: true, sortable: true, searchable: true, filterable: true },
    sku: {
      name: "sku", type: "barcode", label: "الباركود", labelEn: "Barcode", read: true, write: true, sortable: true, searchable: true, filterable: true,
      scan: { type: "lookup", matchKey: "sku", continuous: true, formats: ["ean_13", "code_128", "qr_code"], onMatch: "openRow", onNoMatch: "alert" },
    },
    brand: { name: "brand", type: "string", label: "الشركة", labelEn: "Brand", read: true, write: true, sortable: true, filterable: true },
    price: { name: "price", type: "decimal", label: "السعر", labelEn: "Price", read: true, write: true, sortable: true, filterable: true },
    qty: { name: "qty", type: "int", label: "الكمية", labelEn: "Qty", read: true, write: true, sortable: true, filterable: true },
    status: {
      name: "status", type: "string", label: "الحالة", labelEn: "Status", read: true, write: true, filterable: true,
      options: [
        { label: "متوفر", labelEn: "Active", value: "active" },
        { label: "منخفض", labelEn: "Low", value: "low" },
        { label: "مؤرشف", labelEn: "Archived", value: "archived" },
      ],
    },
    oem: { name: "oem", type: "bool", label: "أصلي", labelEn: "OEM", read: true, write: true, filterable: true },
    updatedAt: { name: "updatedAt", type: "date", label: "آخر تحديث", labelEn: "Updated", read: true, write: false, sortable: true },
    catalogUrl: { name: "catalogUrl", type: "string", label: "الكتالوج", labelEn: "Catalog", read: true, write: true },
    datasheet: { name: "datasheet", type: "file", label: "ورقة البيانات", labelEn: "Datasheet", read: true, write: true, accept: ".pdf,.docx", maxSizeMB: 15, storage: INLINE_STORAGE, allowTextUrlImport: true },
    voiceNote: { name: "voiceNote", type: "audio", label: "ملاحظة صوتية", labelEn: "Voice note", read: true, write: true, maxDurationSec: 120, storage: INLINE_STORAGE },
    clip: { name: "clip", type: "video", label: "مقطع فيديو", labelEn: "Clip", read: true, write: true, maxDurationSec: 60, facing: "environment", storage: INLINE_STORAGE },
    signature: { name: "signature", type: "signature", label: "توقيع المستلم", labelEn: "Signature", read: true, write: true, storage: INLINE_STORAGE },
    costPrice: { name: "costPrice", type: "decimal", label: "سعر الكلفة", labelEn: "Cost", read: true, write: true, sensitive: true },
  },
};

/** Full permission names so local mode checks "parts.*" instead of the default "local.*". */
const PARTS_PERMISSION_MAP: SkPermissionMap = {
  list: "parts.list",
  show: "parts.show",
  create: "parts.create",
  edit: "parts.edit",
  delete: "parts.delete",
  export: "parts.export",
};

type DemoRoleKey = "admin" | "storekeeper" | "viewer";

const DEMO_ROLES: Record<DemoRoleKey, { labelAr: string; labelEn: string; descAr: string; descEn: string; access: SkEffectiveAccess }> = {
  admin: {
    labelAr: "مدير", labelEn: "Admin",
    descAr: "كل الصلاحيات (*)", descEn: "All permissions (*)",
    access: { userId: "u-admin", name: "Admin", role: "admin", permissions: ["*"] },
  },
  storekeeper: {
    labelAr: "أمين مخزن", labelEn: "Storekeeper",
    descAr: "كل parts.* ما عدا الحذف (deny ينتصر)", descEn: "parts.* except delete (deny wins)",
    access: { userId: "u-store", name: "Storekeeper", role: "storekeeper", permissions: ["parts.*"], deny: ["parts.delete"] },
  },
  viewer: {
    labelAr: "مشاهد", labelEn: "Viewer",
    descAr: "عرض فقط بدون إنشاء أو تعديل أو تصدير", descEn: "List/show only",
    access: { userId: "u-view", name: "Viewer", role: "viewer", permissions: ["parts.list", "parts.show"] },
  },
};

const FEATURE_LABELS: Record<SkFeatureKey, { ar: string; en: string }> = {
  sorting: { ar: "الفرز", en: "Sorting" },
  filters: { ar: "الفلاتر", en: "Filters" },
  search: { ar: "البحث", en: "Search" },
  pagination: { ar: "الترقيم", en: "Pagination" },
  selection: { ar: "التحديد", en: "Selection" },
  rowActions: { ar: "إجراءات الصف", en: "Row actions" },
  bulk: { ar: "الإجراءات الجماعية", en: "Bulk" },
  create: { ar: "الإنشاء", en: "Create" },
  export: { ar: "التصدير", en: "Export" },
  columns: { ar: "الأعمدة", en: "Columns" },
  density: { ar: "الكثافة", en: "Density" },
  savedViews: { ar: "العروض المحفوظة", en: "Saved views" },
  persistence: { ar: "الحفظ", en: "Persistence" },
  import: { ar: "الاستيراد", en: "Import" },
  bulkEdit: { ar: "التعديل الجماعي", en: "Bulk edit" },
  aiAssist: { ar: "مساعد الذكاء", en: "AI Assist" },
};

/* ------------------------------- */
/* Small layout helper (local UI)  */
/* ------------------------------- */

const Section: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <section className="border border-slate-200 rounded-lg bg-white p-3 sm:p-4 space-y-3 min-w-0">
    <header>
      <h2 className="sk-text-lg font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="sk-text-xs text-slate-500 mt-0.5">{subtitle}</p>}
    </header>
    {children}
  </section>
);

/* ===================================================================== */

export const SkShowcaseExample: React.FC<{ isAr?: boolean }> = ({ isAr = true }) => {
  /* ---------- 1) Typography ---------- */
  const fontScale = skUseFontScale();

  /* ---------- 2) Access / roles ---------- */
  const [roleKey, setRoleKey] = useState<DemoRoleKey>("admin");
  const access = DEMO_ROLES[roleKey].access;
  const [permProbe, setPermProbe] = useState("parts.delete");
  const [resolved, setResolved] = useState<SkResolvedFeaturesResult | null>(null);

  /* ---------- 3) Full table state ---------- */
  const [rows, setRows] = useState<PartRow[]>(INITIAL_PARTS);
  const [tableMode, setTableMode] = useState<SkResponsiveTableMode>("auto");
  const [lastEvent, setLastEvent] = useState<string>("");

  const columns: SkResponsiveColumn<PartRow>[] = useMemo(
    () => [
      { key: "photo", header: isAr ? "الصورة" : "Photo", priority: 2, sortable: false, cellType: "image", cellOptions: { imageAltField: "name", accept: "image/*", maxSizeMB: 5, storage: INLINE_STORAGE } },
      { key: "name", header: isAr ? "اسم القطعة" : "Part", priority: 1, cellType: "text" },
      {
        key: "sku", header: isAr ? "الباركود" : "Barcode", priority: 1, cellType: "barcode",
        cellOptions: { scan: { type: "lookup", matchKey: "sku", continuous: true, onMatch: "openRow", onNoMatch: "alert" } },
      },
      { key: "brand", header: isAr ? "الشركة" : "Brand", priority: 3, cellType: "text" },
      { key: "price", header: isAr ? "السعر" : "Price", priority: 2, align: "end", cellType: "currency", cellOptions: { currency: "USD", locale: isAr ? "ar-IQ" : "en-US" } },
      { key: "qty", header: isAr ? "الكمية" : "Qty", priority: 2, align: "end", cellType: "number" },
      {
        key: "status", header: isAr ? "الحالة" : "Status", priority: 2, cellType: "badge",
        cellOptions: {
          badgeMap: {
            active: { label: "متوفر", labelEn: "Active", color: "emerald" },
            low: { label: "منخفض", labelEn: "Low", color: "amber" },
            archived: { label: "مؤرشف", labelEn: "Archived", color: "slate" },
          },
        },
      },
      { key: "oem", header: isAr ? "أصلي" : "OEM", priority: 4, cellType: "boolean", cellOptions: { trueLabel: isAr ? "أصلي" : "OEM", falseLabel: isAr ? "بديل" : "Aftermarket" } },
      { key: "updatedAt", header: isAr ? "آخر تحديث" : "Updated", priority: 5, cellType: "date" },
      { key: "catalogUrl", header: isAr ? "الكتالوج" : "Catalog", priority: 5, sortable: false, cellType: "link", cellOptions: { linkLabel: isAr ? "فتح" : "Open" } },
      { key: "datasheet", header: isAr ? "ورقة البيانات" : "Datasheet", priority: 5, sortable: false, cellType: "file", cellOptions: { accept: ".pdf,.docx", maxSizeMB: 15, storage: INLINE_STORAGE } },
      { key: "voiceNote", header: isAr ? "ملاحظة صوتية" : "Voice note", priority: 5, sortable: false, cellType: "audio", cellOptions: { maxDurationSec: 120, storage: INLINE_STORAGE } },
      { key: "clip", header: isAr ? "مقطع" : "Clip", priority: 5, sortable: false, cellType: "video", cellOptions: { maxDurationSec: 60, facing: "environment", storage: INLINE_STORAGE } },
      { key: "signature", header: isAr ? "التوقيع" : "Signature", priority: 5, sortable: false, cellType: "signature", cellOptions: { storage: INLINE_STORAGE } },
      { key: "costPrice", header: isAr ? "سعر الكلفة" : "Cost", priority: 5, align: "end", sensitive: true, cellType: "currency", cellOptions: { currency: "USD" } },
      {
        key: "stockLevel", header: isAr ? "مؤشر المخزون" : "Stock bar", priority: 4, sortable: false,
        // Custom `render` (display only) — the supported alternative to in-cell editing.
        render: (row) => {
          const pct = Math.min(100, Math.round((row.qty / 120) * 100));
          return (
            <span className="inline-block w-20 h-2 rounded bg-slate-200 overflow-hidden" aria-label={`${pct}%`}>
              <span className={`block h-full ${pct < 10 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
            </span>
          );
        },
      },
    ],
    [isAr]
  );

  const tableColumnFilters: SkFiltersSchema = useMemo(
    () => ({
      name: { type: "text", operator: "contains", placeholder: isAr ? "اسم القطعة..." : "Part name..." },
      sku: { type: "text", operator: "eq", scan: { mode: "replace", formats: ["ean_13", "code_128", "qr_code"] } },
      brand: {
        type: "multiSelect", operator: "in",
        options: Array.from(new Set(INITIAL_PARTS.map((p) => p.brand))).map((b) => ({ label: b, value: b })),
      },
      price: { type: "numberRange", operator: "between" },
      qty: { type: "number", operator: "lte", allowOperatorSwitch: true },
      status: { type: "select", operator: "eq", options: PARTS_DEFINITION.fields.status.options },
      oem: { type: "boolean", operator: "eq" },
      updatedAt: { type: "dateRange", operator: "between" },
    }),
    [isAr]
  );

  /** Pure resolver (same logic SkDataTable uses internally) — useful for building custom UIs. */
  const precomputed = useMemo(
    () =>
      skResolveFeatures<PartRow>({
        requestedFeatures: { sorting: true, filters: true, search: true, export: ["csv", "xlsx"], create: true, import: true, bulkEdit: true, rowActions: true, selection: "multiple" },
        resource: "parts",
        access,
        resourceDefinition: PARTS_DEFINITION,
        columns,
        permissionMap: PARTS_PERMISSION_MAP,
        isLocalMode: true,
      }),
    [access, columns]
  );

  /* ---------- 4) Standalone hooks (no SkDataTable) ---------- */
  const search = skUseSearch({ debounceMs: 250, maxChars: 80 });

  const standaloneFilters = skUseFilters({
    columns: {
      brand: tableColumnFilters.brand,
      status: tableColumnFilters.status,
      qty: tableColumnFilters.qty,
    },
  });

  const sorting = skUseSorting({
    initialSorters: [{ field: "name", order: "asc" }],
    maxSort: 2,
    allowedFields: ["name", "brand", "price", "qty"],
  });

  const density = skUseDensity({ initialDensity: "normal" });

  const standaloneFiltered = useMemo(() => {
    const q = search.state.debouncedQuery.trim().toLowerCase();
    let list = rows.filter((r) => !q || r.name.toLowerCase().includes(q) || r.sku.includes(q) || r.brand.toLowerCase().includes(q));
    for (const f of standaloneFilters.crudFilters) {
      const v = f.value as unknown;
      list = list.filter((r) => {
        const cell = r[f.field] as unknown;
        if (f.operator === "in" && Array.isArray(v)) return v.length === 0 || v.includes(String(cell));
        if (f.operator === "eq") return String(cell) === String(v);
        if (f.operator === "ne") return String(cell) !== String(v);
        const n = Number(cell);
        const m = Number(v);
        if (f.operator === "gt") return n > m;
        if (f.operator === "gte") return n >= m;
        if (f.operator === "lt") return n < m;
        if (f.operator === "lte") return n <= m;
        return true;
      });
    }
    const sorters: CrudSort[] = sorting.state.sorters;
    return [...list].sort((a, b) => {
      for (const s of sorters) {
        const av = a[s.field] as string | number;
        const bv = b[s.field] as string | number;
        if (av === bv) continue;
        const cmp = av > bv ? 1 : -1;
        return s.order === "asc" ? cmp : -cmp;
      }
      return 0;
    });
  }, [rows, search.state.debouncedQuery, sorting.state.sorters, standaloneFilters.crudFilters]);

  const pagination = skUsePagination({
    initialPageSize: 3,
    total: standaloneFiltered.length,
    totalIncluded: true,
    hasNext: false,
  });

  const pageRows = useMemo(() => {
    const start = (pagination.state.currentPage - 1) * pagination.state.pageSize;
    return standaloneFiltered.slice(start, start + pagination.state.pageSize);
  }, [pagination.state.currentPage, pagination.state.pageSize, standaloneFiltered]);

  const filterChips = standaloneFilters.crudFilters.map((f) => ({
    id: f.field,
    label: `${f.field}: ${Array.isArray(f.value) ? f.value.join(", ") : String(f.value)}`,
    onRemove: () => standaloneFilters.clearColumnFilter(f.field),
  }));

  const densityPad = density.state.density === "compact" ? "py-1" : density.state.density === "comfortable" ? "py-3" : "py-2";

  /* ---------- 5) Media form ---------- */
  const [media, setMedia] = useState<Record<SkMediaFieldType, SkMediaFieldValue>>({
    file: null, image: null, barcode: "", audio: null, video: null, signature: null, location: null,
  });
  const [mediaError, setMediaError] = useState<SkMediaError | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const [scanText, setScanText] = useState("");
  const [lastScan, setLastScan] = useState<SkScanResolveResult | null>(null);
  const capabilities = useMemo(() => skDetectMediaCapabilities(), []);

  const setMediaValue = (kind: SkMediaFieldType) => (value: SkMediaFieldValue) =>
    setMedia((prev) => ({ ...prev, [kind]: value }));

  const mediaOptions = {
    file: { accept: ".pdf,.docx,image/*", maxSizeMB: 15, multiple: true, storage: INLINE_STORAGE },
    image: { accept: "image/jpeg,image/png,image/webp", maxSizeMB: 5, facing: "environment" as const, storage: INLINE_STORAGE },
    barcode: { scan: { type: "field" as const, formats: ["ean_13", "code_128", "qr_code"], mode: "replace" as const } },
    audio: { maxDurationSec: 120, maxSizeMB: 10, storage: INLINE_STORAGE },
    video: { maxDurationSec: 60, maxSizeMB: 50, facing: "environment" as const, storage: INLINE_STORAGE },
    signature: { storage: INLINE_STORAGE },
  };

  const mediaKinds: Array<{ kind: SkMediaFieldType; ar: string; en: string }> = [
    { kind: "file", ar: "مرفقات", en: "Attachments" },
    { kind: "image", ar: "صورة القطعة", en: "Part photo" },
    { kind: "barcode", ar: "الباركود", en: "Barcode" },
    { kind: "audio", ar: "ملاحظة صوتية", en: "Voice note" },
    { kind: "video", ar: "مقطع فيديو", en: "Video clip" },
    { kind: "signature", ar: "توقيع المستلم", en: "Signature" },
  ];

  const renderMediaField = (kind: SkMediaFieldType, label: string) => {
    const common = {
      name: kind,
      label,
      value: media[kind],
      onChange: setMediaValue(kind),
      isAr,
      onError: setMediaError,
    };
    switch (kind) {
      case "file": return <SkFileField {...common} options={mediaOptions.file} />;
      case "image": return <SkImageField {...common} options={mediaOptions.image} />;
      case "barcode": return <SkBarcodeField {...common} options={mediaOptions.barcode} />;
      case "audio": return <SkAudioField {...common} options={mediaOptions.audio} />;
      case "video": return <SkVideoField {...common} options={mediaOptions.video} />;
      case "signature": return <SkSignatureField {...common} options={mediaOptions.signature} />;
      default: return null;
    }
  };

  const L = (ar: string, en: string) => (isAr ? ar : en);

  /* ================================ RENDER ================================ */
  return (
    <div className="space-y-4 sm:space-y-5" dir={isAr ? "rtl" : "ltr"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="sk-title-xl font-bold text-slate-900">
            {L("مثال شامل لإضافة sk — مخزون قطع الورشة", "sk Showcase — Workshop Parts Inventory")}
          </h1>
          <p className="sk-body-fluid text-slate-600 mt-1 max-w-3xl">
            {L(
              "ملف واحد يستعرض الجدول المتكامل والصلاحيات والخطافات المستقلة وحقول الوسائط والتحكم بحجم الخط، باستخدام الواجهة العامة src/sk فقط وبدون سيرفر.",
              "One file demonstrating the full table, access, standalone hooks, media fields and font scale using only the public src/sk API, no server required."
            )}
          </p>
        </div>
        <SkFontScaleControl />
      </div>

      {/* ---------------- 1) Typography ---------------- */}
      <Section
        title={L("1) حجم الخط (skUseFontScale)", "1) Font scale (skUseFontScale)")}
        subtitle={L("الأحجام عبر متغيرات --sk-text-* فقط", "Sizes via --sk-text-* variables only")}
      >
        <div className="flex flex-wrap items-center gap-2">
          {SK_FONT_SCALE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => fontScale.actions.setScaleByKey(opt.key)}
              aria-pressed={fontScale.state.scaleKey === opt.key}
              className={`sk-touch-target px-3 rounded-lg border sk-text-sm ${
                fontScale.state.scaleKey === opt.key ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {opt.key} · {opt.value}
            </button>
          ))}
          <button type="button" onClick={fontScale.actions.resetScale} className="sk-touch-target px-3 rounded-lg border border-slate-200 sk-text-sm">
            {L("استعادة", "Reset")}
          </button>
          <span className="sk-text-xs text-slate-500">
            --sk-font-scale = <code dir="ltr">{fontScale.state.scale}</code>
          </span>
        </div>
      </Section>

      {/* ---------------- 2) Access ---------------- */}
      <Section
        title={L("2) الصلاحيات (skCan و skResolveFeatures)", "2) Access (skCan & skResolveFeatures)")}
        subtitle={L("بدّل الدور لترى كيف تُفعَّل الميزات أو تُعطَّل تلقائياً", "Switch role to see features auto-enable/disable")}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(Object.keys(DEMO_ROLES) as DemoRoleKey[]).map((key) => {
            const r = DEMO_ROLES[key];
            const active = key === roleKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setRoleKey(key)}
                aria-pressed={active}
                className={`sk-touch-target text-start p-2.5 rounded-lg border ${active ? "border-sky-500 bg-sky-50" : "border-slate-200 bg-white"}`}
              >
                <div className="sk-text-sm font-semibold text-slate-800">{L(r.labelAr, r.labelEn)}</div>
                <div className="sk-text-xs text-slate-500">{L(r.descAr, r.descEn)}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sk-text-xs text-slate-600" htmlFor="sk-perm-probe">skCan(access, …)</label>
          <input
            id="sk-perm-probe"
            dir="ltr"
            value={permProbe}
            onChange={(e) => setPermProbe(e.target.value)}
            className="sk-touch-target px-2 rounded-lg border border-slate-200 sk-text-sm font-mono"
          />
          <span className={`sk-text-xs font-semibold ${skCan(access, permProbe) ? "text-emerald-600" : "text-rose-600"}`}>
            {skCan(access, permProbe) ? L("مسموح", "Allowed") : L("مرفوض", "Denied")}
          </span>
          <span className="sk-text-xs text-slate-500">
            {L("حقول قابلة للكتابة:", "Writable fields:")} {precomputed.writableFields.length}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
          {(Object.entries((resolved ?? precomputed).features) as Array<[SkFeatureKey, { enabled: boolean; reason: string }]>).map(
            ([key, f]) => (
              <div key={key} className={`px-2 py-1 rounded border sk-text-xs ${f.enabled ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
                <div className="font-medium text-slate-800">{L(FEATURE_LABELS[key].ar, FEATURE_LABELS[key].en)}</div>
                <div className="text-slate-500 font-mono" dir="ltr">{f.reason}</div>
              </div>
            )
          )}
        </div>
      </Section>

      {/* ---------------- 3) Full SkDataTable ---------------- */}
      <Section
        title={L("3) الجدول المتكامل SkDataTable", "3) Full SkDataTable")}
        subtitle={L(
          "كل الميزات + كل أنواع الخلايا + شريط أدوات Priority+ + فلاتر بالمسح + حفظ العرض",
          "All features + every cell type + Priority+ toolbar + scan filters + persistence"
        )}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(["auto", "scroll", "cards", "collapse"] as SkResponsiveTableMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setTableMode(m)}
              aria-pressed={tableMode === m}
              className={`sk-touch-target px-3 rounded-lg border sk-text-xs ${tableMode === m ? "bg-slate-900 text-white border-slate-900" : "border-slate-200"}`}
            >
              {m}
            </button>
          ))}
          <button type="button" onClick={() => setRows(INITIAL_PARTS)} className="sk-touch-target px-3 rounded-lg border border-slate-200 sk-text-xs">
            {L("إعادة البيانات", "Reset data")}
          </button>
          {lastEvent && <span className="sk-text-xs text-slate-500 truncate">{lastEvent}</span>}
        </div>

        <SkDataTable<PartRow>
          key={roleKey /* remount so local data mutations start fresh per role */}
          data={rows}
          columns={columns}
          rowKey={(row) => row.id}
          mode={tableMode}
          isAr={isAr}
          access={access}
          resourceDefinition={PARTS_DEFINITION}
          permissionMap={PARTS_PERMISSION_MAP}
          persistKey={`sk-showcase-parts-${roleKey}`}
          storageAdapter={platformStorageAdapter}
          initialDensity="normal"
          initialPageSize={5}
          pageSizeOptions={[5, 10, 25]}
          initialSorters={[{ field: "name", order: "asc" }]}
          columnFilters={tableColumnFilters}
          filterSource="manual"
          exportFilename="parts-inventory"
          maxExportRows={1000}
          onExportFile={platformShareFile}
          onCreateRecord={(values) => {
            const nextId = Math.max(0, ...rows.map((r) => r.id)) + 1;
            setRows((prev) => [...prev, { ...(INITIAL_PARTS[0]), ...values, id: nextId } as PartRow]);
            setLastEvent(L(`تم إنشاء السجل #${nextId}`, `Created #${nextId}`));
          }}
          onSelectionChange={(sel) => setLastEvent(L(`المحدد: ${sel.length}`, `Selected: ${sel.length}`))}
          onResolvedFeatures={setResolved}
          emptyMessage={L("لا توجد قطع مطابقة", "No matching parts")}
          edgeToEdgeMobile
          toolbar={{
            overflow: "auto",
            maxVisible: 4,
            actionPriorities: { create: "primary", search: "primary", data: "secondary", view: "overflow" },
          }}
          primaryActions={
            <SkScanButton<PartRow>
              isAr={isAr}
              compact
              label={L("مسح قطعة", "Scan part")}
              target={{
                type: "lookup",
                matchKey: "sku",
                rows,
                getRowId: (r) => r.id,
                continuous: false,
                formats: ["ean_13", "code_128", "qr_code"],
                onMatch: "none",
                onNoMatch: "alert",
                onLookupMatch: (row) => setLastEvent(L(`تم العثور على: ${row.name}`, `Found: ${row.name}`)),
                onNoMatchAlert: (code) => setLastEvent(L(`لا توجد قطعة بالرمز ${code}`, `No part for ${code}`)),
              }}
            />
          }
          features={{
            sorting: true,
            filters: true,
            search: true,
            pagination: true,
            selection: "multiple",
            columnPicker: true,
            density: true,
            export: ["csv", "xlsx"],
            rowActions: true,
            create: true,
            savedViews: true,
            import: { maxRows: 2000, chunkSize: 100 },
            bulkEdit: true,
          }}
        />
      </Section>

      {/* ---------------- 4) Standalone hooks ---------------- */}
      <Section
        title={L("4) الخطافات المستقلة بدون SkDataTable", "4) Standalone hooks without SkDataTable")}
        subtitle={L("كل خطاف يرجع { state, actions, enabled }", "Each hook returns { state, actions, enabled }")}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[12rem]">
            <SkSearchInput
              value={search.state.query}
              onChange={search.actions.setQuery}
              onClear={search.actions.clearQuery}
              maxLength={80}
              isAr={isAr}
              enableScan
              scanConfig={{ type: "search", mode: "replace", formats: ["ean_13", "code_128", "qr_code"] }}
            />
          </div>
          <SkCompactFilterPanel
            columns={[
              { key: "brand", label: L("الشركة", "Brand") },
              { key: "status", label: L("الحالة", "Status") },
              { key: "qty", label: L("الكمية", "Qty"), align: "end" },
            ]}
            skFilters={standaloneFilters}
            isAr={isAr}
            bottomSheet
          />
          <SkDensitySwitcher density={density.state.density} onChange={density.actions.setDensity} isAr={isAr} />
        </div>

        <SkFilterChips chips={filterChips} onClearAll={standaloneFilters.clearAllFilters} isAr={isAr} />

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full sk-text-sm">
            <thead className="bg-slate-50">
              <tr>
                {[
                  { key: "photo", label: L("الصورة", "Photo"), sortable: false },
                  { key: "name", label: L("القطعة", "Part"), sortable: true },
                  { key: "brand", label: L("الشركة", "Brand"), sortable: true },
                  { key: "status", label: L("الحالة", "Status"), sortable: false },
                  { key: "qty", label: L("الكمية", "Qty"), sortable: true },
                ].map((h) => {
                  const s = sorting.state.sorters.find((x) => x.field === h.key);
                  return (
                    <th key={h.key} className="px-2 py-2 text-start font-semibold text-slate-700">
                      {h.sortable ? (
                        <button
                          type="button"
                          className="sk-inline-btn inline-flex items-center gap-1"
                          onClick={(e) => sorting.actions.toggleSort(h.key, e.shiftKey)}
                          title={L("Shift للفرز المتعدد", "Shift for multi-sort")}
                        >
                          {h.label}
                          <span aria-hidden="true">{s ? (s.order === "asc" ? "▲" : "▼") : "↕"}</span>
                        </button>
                      ) : (
                        h.label
                      )}
                    </th>
                  );
                })}
              </tr>
              <SkColumnFilterRow
                columns={[
                  { key: "photo" },
                  { key: "name" },
                  { key: "brand", label: L("الشركة", "Brand") },
                  { key: "status", label: L("الحالة", "Status") },
                  { key: "qty", label: L("الكمية", "Qty"), align: "end" },
                ]}
                skFilters={standaloneFilters}
                isAr={isAr}
              />
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className={`px-2 ${densityPad}`}>
                    <SkMediaCell kind="image" value={r.photo} alt={r.name} isAr={isAr} />
                  </td>
                  <td className={`px-2 ${densityPad}`}>{r.name}</td>
                  <td className={`px-2 ${densityPad}`}>{r.brand}</td>
                  <td className={`px-2 ${densityPad}`}>{r.status}</td>
                  <td className={`px-2 ${densityPad} text-end`}>{r.qty}</td>
                </tr>
              ))}
              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-2 py-4 text-center text-slate-500">{L("لا نتائج", "No results")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <SkPagination
          currentPage={pagination.state.currentPage}
          pageSize={pagination.state.pageSize}
          total={pagination.state.total}
          totalIncluded={pagination.state.totalIncluded}
          hasNext={pagination.state.hasNext}
          pageSizeOptions={[3, 5, 10]}
          onPageChange={pagination.actions.setCurrentPage}
          onPageSizeChange={pagination.actions.setPageSize}
          isAr={isAr}
        />
      </Section>

      {/* ---------------- 5) Media fields ---------------- */}
      <Section
        title={L("5) حقول الوسائط والإدخال الخاصة", "5) Media & special input fields")}
        subtitle={L(
          "التخزين هنا inline (معاينة محلية). في الإنتاج غيّر provider إلى server أو signedUrl",
          "Storage is inline (local preview). Use server or signedUrl in production"
        )}
      >
        <div className="flex flex-wrap gap-1.5 sk-text-xs" dir="ltr">
          {(
            [
              ["secure", capabilities.isSecureContext],
              ["native", capabilities.isNativePlatform],
              ["camera", capabilities.hasCamera],
              ["mic", capabilities.hasMicrophone],
              ["recorder", capabilities.hasMediaRecorder],
              ["BarcodeDetector", capabilities.hasBarcodeDetector],
            ] as Array<[string, boolean]>
          ).map(([k, v]) => (
            <span key={k} className={`px-2 py-0.5 rounded border ${v ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
              {k}: {v ? "yes" : "no"}
            </span>
          ))}
        </div>

        <SkMediaErrorBanner error={mediaError} onDismiss={() => setMediaError(null)} isAr={isAr} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {mediaKinds.map(({ kind, ar, en }) => (
            <div key={kind} className="border border-slate-100 rounded-lg p-2.5 min-w-0">
              {renderMediaField(kind, L(ar, en))}
            </div>
          ))}
        </div>

        <div className="border border-slate-100 rounded-lg p-2.5 space-y-2">
          <div className="sk-text-sm font-semibold text-slate-800">
            {L("زر مسح مرتبط بحقل نصي (SkScanButton + targetRef)", "Scan button bound to an input (SkScanButton + targetRef)")}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={scanInputRef}
              value={scanText}
              onChange={(e) => setScanText(e.target.value)}
              placeholder={L("رقم القطعة أو الباركود", "Part number or barcode")}
              className="sk-touch-target flex-1 min-w-[10rem] px-2 rounded-lg border border-slate-200"
            />
            <SkScanButton
              isAr={isAr}
              targetRef={scanInputRef}
              scanConfig={{ type: "field", mode: "append", appendSeparator: ", ", continuous: true, formats: ["ean_13", "code_128", "qr_code"] }}
              onScanned={(code, result) => {
                setScanText((prev) => result.nextValue ?? (prev ? `${prev}, ${code}` : code));
                setLastScan(result);
              }}
            />
          </div>
          {lastScan && (
            <div className="sk-text-xs text-slate-500 font-mono" dir="ltr">
              {lastScan.actionTaken} · {lastScan.sanitizedCode}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="sk-text-sm font-semibold text-slate-800">
            {L("القيم المخزّنة (SkMediaValue) ومعاينتها", "Stored values (SkMediaValue) & preview")}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {mediaKinds.map(({ kind, ar, en }) => {
              const v = media[kind];
              const list = Array.isArray(v) ? v : v ? [v] : [];
              return (
                <div key={kind} className="border border-slate-100 rounded-lg p-2 space-y-1.5 min-w-0">
                  <div className="sk-text-xs font-medium text-slate-700">{L(ar, en)}</div>
                  {kind === "barcode" ? (
                    <SkMediaCell kind="barcode" value={v} isAr={isAr} />
                  ) : list.length === 0 ? (
                    <span className="sk-text-xs text-slate-400">{L("فارغ", "Empty")}</span>
                  ) : (
                    list.filter(skIsMediaValue).map((item, i) => (
                      <SkMediaPreview
                        key={`${kind}-${i}`}
                        kind={kind}
                        value={item}
                        isAr={isAr}
                        onRemove={() =>
                          setMediaValue(kind)(Array.isArray(v) ? v.filter((_, idx) => idx !== i) : null)
                        }
                      />
                    ))
                  )}
                </div>
              );
            })}
          </div>
          <pre dir="ltr" className="sk-text-xs bg-slate-50 border border-slate-100 rounded-lg p-2 overflow-x-auto max-h-48">
            {JSON.stringify(media, (_k, val) => (typeof val === "string" && val.startsWith("data:") ? `${val.slice(0, 40)}…` : val), 2)}
          </pre>
        </div>
      </Section>
    </div>
  );
};

export default SkShowcaseExample;
