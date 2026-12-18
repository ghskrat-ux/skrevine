import React, { useMemo, useState } from "react";
import { useGetLocale, useMany, useTranslate } from "@refinedev/core";
import { ArrowDown, ArrowUp, Filter, RotateCcw } from "lucide-react";
import {
  SkColumnFilterRow,
  SkCompactFilterPanel,
  skUseTable,
  type SkFiltersSchema,
  type SkFilterSourceMode,
  type SkFilterType,
} from "../sk";
import type { Category, Post } from "../types";
import { API_URL } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";
import { CodeNote } from "./CodeNote";

const DEFAULT_MANUAL_SCHEMA: SkFiltersSchema = {
  id: { type: "number", operator: "eq", placeholder: "#" },
  title: { type: "text", operator: "contains", placeholder: "ابحث في العنوان..." },
  categoryId: {
    type: "select",
    operator: "eq",
    options: [
      { label: "أساسيات الإطار", labelEn: "Core Basics", value: "1" },
      { label: "البيانات والربط", labelEn: "Data & API", value: "2" },
      { label: "الأمان والصلاحيات", labelEn: "Auth & Access", value: "3" },
      { label: "الترجمة والإشعارات", labelEn: "i18n & Alerts", value: "4" },
    ],
  },
  status: {
    type: "multiSelect",
    operator: "in",
    options: [
      { label: "منشور", labelEn: "Published", value: "published" },
      { label: "مسودة", labelEn: "Draft", value: "draft" },
      { label: "مرفوض", labelEn: "Rejected", value: "rejected" },
    ],
  },
  views: { type: "numberRange", operator: "between" },
  featured: { type: "boolean", operator: "eq" },
  createdAt: { type: "dateRange", operator: "between" },
};

const ALL_FILTER_TYPES: Array<{ type: SkFilterType; labelAr: string; labelEn: string }> = [
  { type: "text", labelAr: "نص (text)", labelEn: "text" },
  { type: "number", labelAr: "رقم (number)", labelEn: "number" },
  { type: "numberRange", labelAr: "نطاق أرقام (numberRange)", labelEn: "numberRange" },
  { type: "select", labelAr: "قائمة مفردة (select)", labelEn: "select" },
  { type: "multiSelect", labelAr: "اختيار متعدد (multiSelect)", labelEn: "multiSelect" },
  { type: "date", labelAr: "تاريخ (date)", labelEn: "date" },
  { type: "dateRange", labelAr: "نطاق تاريخ (dateRange)", labelEn: "dateRange" },
  { type: "boolean", labelAr: "منطقي نعم/لا (boolean)", labelEn: "boolean" },
];

export const SkFiltersExample: React.FC = () => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";

  const [sourceMode, setSourceMode] = useState<SkFilterSourceMode>("server");
  const [manualSchema, setManualSchema] = useState<SkFiltersSchema>(DEFAULT_MANUAL_SCHEMA);
  const [showJsonInspector, setShowJsonInspector] = useState(false);

  const {
    tableQuery,
    result,
    currentPage,
    setCurrentPage,
    pageCount,
    sorters,
    setSorters,
    skFilters,
    containerRef,
    isCompact,
  } = skUseTable<Post>({
    resource: "posts",
    apiUrl: API_URL,
    getHeaders: getAuthHeaders,
    includeTotal: true,
    pagination: { currentPage: 1, pageSize: 6 },
    sorters: { initial: [{ field: "id", order: "asc" }] },
    syncWithLocation: false,
    enableServerFilters: true,
    columnFilters: manualSchema,
    filterSource: sourceMode,
  });

  const posts = result.data ?? [];
  const total = result.total ?? 0;

  const categoryIds = useMemo(
    () => Array.from(new Set(posts.map((p) => p.categoryId).filter(Boolean))),
    [posts]
  );

  const { result: categoriesResult } = useMany<Category>({
    resource: "categories",
    ids: categoryIds,
    queryOptions: { enabled: categoryIds.length > 0 },
  });

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    (categoriesResult.data ?? []).forEach((c) => map.set(String(c.id), c));
    return map;
  }, [categoriesResult.data]);

  const toggleSort = (field: string) => {
    const existing = sorters.find((s) => s.field === field);
    const nextOrder = existing?.order === "asc" ? "desc" : "asc";
    setSorters([{ field, order: nextOrder }]);
  };

  const renderSortIcon = (field: string) => {
    const existing = sorters.find((s) => s.field === field);
    if (!existing) return null;
    return existing.order === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-sky-600" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-sky-600" />
    );
  };

  const handleManualTypeChange = (field: string, nextType: SkFilterType) => {
    skFilters.clearColumnFilter(field);
    setManualSchema((prev) => {
      const existing = prev[field] ?? { type: nextType };
      const needsOptions = nextType === "select" || nextType === "multiSelect";
      return {
        ...prev,
        [field]: {
          ...existing,
          type: nextType,
          operator: undefined,
          options:
            needsOptions && !existing.options
              ? DEFAULT_MANUAL_SCHEMA[field]?.options ?? [
                  { label: "منشور", labelEn: "Published", value: "published" },
                  { label: "مسودة", labelEn: "Draft", value: "draft" },
                ]
              : existing.options,
        },
      };
    });
  };

  const tableColumns = [
    { key: "id", label: t("posts.fields.id"), align: "start" as const },
    { key: "title", label: t("posts.fields.title"), align: "start" as const },
    { key: "categoryId", label: t("posts.fields.category"), align: "start" as const },
    { key: "status", label: t("posts.fields.status"), align: "start" as const },
    { key: "views", label: t("posts.fields.views"), align: "end" as const },
    { key: "featured", label: isAr ? "مميز" : "Featured", align: "start" as const },
    { key: "createdAt", label: t("posts.fields.createdAt"), align: "start" as const },
  ];

  return (
    <div className="space-y-3 sm:space-y-4 min-w-0 max-w-full">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr
              ? "skUseTable و skUseFilters — فلاتر الأعمدة المشتقة"
              : "skUseTable & skUseFilters — Column Filters"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1 max-w-3xl">
            {isAr
              ? "خطاف مطوّر يضيف صف الفلترة تلقائياً تحت أسماء الأعمدة بكل الأنواع (نص، رقم، نطاق أرقام، قائمة، متعدد، تاريخ، نطاق تاريخ، منطقي)، سواء بالتحديد اليدوي أو عبر رصد كائن filters في JSON السيرفر."
              : "Derived hook adding per-column filter inputs right under each header for all filter types, driven manually or auto-detected from the server JSON `filters` schema."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {skFilters.activeCount > 0 && (
            <button
              type="button"
              onClick={() => skFilters.clearAllFilters()}
              className="inline-flex items-center gap-1.5 px-3 py-2 sk-text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `مسح الفلاتر (${skFilters.activeCount})`
                  : `Clear (${skFilters.activeCount})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher: Server JSON Auto-Detect vs Manual Config */}
      <div className="border border-slate-200 rounded-lg bg-white p-2.5 sm:p-3 space-y-2.5 min-w-0 max-w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-center gap-2 sk-text-xs text-slate-600 min-w-0">
            <Filter className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              {isAr ? "مصدر تحديد نوع الفلتر:" : "Filter schema source:"}{" "}
              <strong className="text-slate-900">
                {skFilters.activeSource === "server"
                  ? isAr
                    ? "مرصود من JSON السيرفر (filters)"
                    : "Detected from Server JSON"
                  : isAr
                  ? "محدد يدوياً من المستخدم/المطور"
                  : "Defined manually"}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="flex flex-wrap max-w-full items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSourceMode("server")}
                className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sourceMode === "server"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {isAr ? "تلقائي من JSON السيرفر" : "Auto (Server JSON)"}
              </button>
              <button
                type="button"
                onClick={() => setSourceMode("manual")}
                className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sourceMode === "manual"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {isAr ? "يدوي (تخصيص الأعمدة)" : "Manual (Custom Types)"}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowJsonInspector((v) => !v)}
              className="px-3 py-1.5 sk-text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              {showJsonInspector
                ? isAr
                  ? "إخفاء JSON السيرفر"
                  : "Hide Server JSON"
                : isAr
                ? "عرض JSON المرصود"
                : "Inspect Server JSON"}
            </button>
          </div>
        </div>

        {/* Interactive Manual Type Customizer */}
        {sourceMode === "manual" && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="sk-text-xs font-medium text-slate-700">
              {isAr
                ? "غيّر نوع الفلتر لأي عمود وشاهد تغير مربع الفلترة أسفل اسم العمود فوراً:"
                : "Change any column's filter type below and watch its header input transform immediately:"}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {tableColumns.map((col) => {
                const curType = manualSchema[col.key]?.type ?? "text";
                return (
                  <div key={col.key} className="space-y-1">
                    <label
                      htmlFor={`manual-type-${col.key}`}
                      className="block sk-text-xs font-mono text-slate-500"
                    >
                      {col.key}
                    </label>
                    <select
                      id={`manual-type-${col.key}`}
                      value={curType}
                      onChange={(e) =>
                        handleManualTypeChange(col.key, e.target.value as SkFilterType)
                      }
                      className="w-full px-2 py-1 sk-text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-sky-500"
                    >
                      {ALL_FILTER_TYPES.map((ft) => (
                        <option key={ft.type} value={ft.type}>
                          {isAr ? ft.labelAr : ft.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Server JSON `filters` Inspector */}
        {showJsonInspector && (
          <div className="pt-3 border-t border-slate-100">
            <p className="sk-text-xs text-slate-600 mb-2">
              {isAr
                ? "جزء `filters` الذي رصده `skUseTable` داخل استجابة JSON من السيرفر:"
                : "The `filters` schema block detected by `skUseTable` inside the server JSON payload:"}
            </p>
            <pre
              dir="ltr"
              className="p-3 rounded-lg bg-slate-50 border border-slate-200 sk-text-xs font-mono text-slate-800 overflow-x-auto max-h-56 text-left"
            >
              {JSON.stringify(
                {
                  data: `[${posts.length} rows]`,
                  total,
                  filters: skFilters.serverSchema ?? {},
                },
                null,
                2
              )}
            </pre>
          </div>
        )}
      </div>

      {/* Table with Column Filter Row directly under each column header (or compact dropdown < 600px) */}
      <div
        ref={containerRef}
        className="sk-table-container border border-slate-200 rounded-lg bg-white overflow-hidden"
      >
        {isCompact && (
          <SkCompactFilterPanel columns={tableColumns} skFilters={skFilters} isAr={isAr} />
        )}
        <div className="sk-table-scroll">
          <table className="w-full sk-text-sm border-collapse">
            <thead>
              {/* Row 1: Column Names & Sorters */}
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 sk-text-xs font-semibold">
                <th className="py-3 px-3 text-start whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("id")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>{t("posts.fields.id")}</span>
                    {renderSortIcon("id")}
                  </button>
                </th>
                <th className="py-3 px-3 text-start whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("title")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>{t("posts.fields.title")}</span>
                    {renderSortIcon("title")}
                  </button>
                </th>
                <th className="py-3 px-3 text-start whitespace-nowrap">
                  {t("posts.fields.category")}
                </th>
                <th className="py-3 px-3 text-start whitespace-nowrap">
                  {t("posts.fields.status")}
                </th>
                <th className="py-3 px-3 text-end whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("views")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>{t("posts.fields.views")}</span>
                    {renderSortIcon("views")}
                  </button>
                </th>
                <th className="py-3 px-3 text-start whitespace-nowrap">
                  {isAr ? "مميز" : "Featured"}
                </th>
                <th className="py-3 px-3 text-start whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("createdAt")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>{t("posts.fields.createdAt")}</span>
                    {renderSortIcon("createdAt")}
                  </button>
                </th>
              </tr>

              {/* Row 2: Injected automatically by SkColumnFilterRow under every column */}
              <SkColumnFilterRow
                columns={tableColumns}
                skFilters={skFilters}
                isCompact={isCompact}
                isAr={isAr}
              />
            </thead>

            <tbody className="divide-y divide-slate-100">
              {tableQuery.isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="h-11">
                    <td className="px-3 py-3" colSpan={7}>
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-full" />
                    </td>
                  </tr>
                ))
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center space-y-3">
                    <p className="sk-text-sm text-slate-500">
                      {isAr ? "لا توجد نتائج مطابقة لفلاتر الأعمدة." : "No records match the column filters."}
                    </p>
                    <button
                      type="button"
                      onClick={() => skFilters.clearAllFilters()}
                      className="px-3 py-1.5 sk-text-xs font-medium text-sky-700 border border-sky-200 rounded-md hover:bg-sky-50"
                    >
                      {isAr ? "إعادة ضبط الفلاتر" : "Reset Column Filters"}
                    </button>
                  </td>
                </tr>
              ) : (
                posts.map((post) => {
                  const cat = categoryMap.get(String(post.categoryId));
                  return (
                    <tr key={post.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-mono sk-text-xs text-slate-500 tabular-nums">
                        #{post.id}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 max-w-[230px] truncate">
                        {post.title}
                      </td>
                      <td className="py-3 px-3 sk-text-xs text-slate-600 whitespace-nowrap">
                        {cat ? (isAr ? cat.title : cat.titleEn) : `#${post.categoryId}`}
                      </td>
                      <td className="py-3 px-3 sk-text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            post.status === "published"
                              ? "text-emerald-700"
                              : post.status === "draft"
                              ? "text-amber-700"
                              : "text-rose-700"
                          }
                        >
                          {t(`status.${post.status}`)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-end font-mono sk-text-xs text-slate-700 tabular-nums">
                        {post.views}
                      </td>
                      <td className="py-3 px-3 sk-text-xs whitespace-nowrap text-slate-700">
                        {post.featured ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No"}
                      </td>
                      <td className="py-3 px-3 font-mono sk-text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {post.createdAt}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 sm:px-3 border-t border-slate-200 bg-slate-50 sk-text-xs text-slate-600">
          <span className="tabular-nums">
            {isAr
              ? `إجمالي السجلات: ${total} · صفحة ${currentPage} من ${Math.max(pageCount, 1)}`
              : `Total: ${total} · Page ${currentPage} of ${Math.max(pageCount, 1)}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              {isAr ? "السابق" : "Previous"}
            </button>
            <button
              type="button"
              disabled={currentPage >= pageCount}
              onClick={() => setCurrentPage(currentPage + 1)}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              {isAr ? "التالي" : "Next"}
            </button>
          </div>
        </div>
      </div>

      <CodeNote
        title="skUseTable + skUseFilters + SkColumnFilterRow"
        endpoint="GET /api/posts?_withFilters=1"
        code={`// 1. استخدام النسخة المطورة skUseTable بدلاً من useTable
const { result, skFilters } = skUseTable({
  resource: "posts",
  enableServerFilters: true, // يرصد حقل filters من JSON السيرفر تلقائياً
  filterSource: "${sourceMode}",
  columnFilters: {
    views: { type: "numberRange", operator: "between" },
    status: { type: "multiSelect", operator: "in", options: [...] },
  },
});

// 2. يضيف صف الفلاتر تحت كل عمود تلقائياً داخل <thead>
<SkColumnFilterRow columns={columns} skFilters={skFilters} />`}
      />
    </div>
  );
};
