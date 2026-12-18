import React, { useMemo, useState } from "react";
import { useGetLocale, useMany, useTranslate } from "@refinedev/core";
import {
  SkResponsiveTable,
  skUseTable,
  type SkColumnPriority,
  type SkResponsiveColumn,
  type SkResponsiveTableMode,
} from "../sk";
import type { Category, Post } from "../types";
import { API_URL } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";
import { CodeNote } from "./CodeNote";

const COLUMN_PRIORITY: Record<string, SkColumnPriority> = {
  id: 1,
  title: 1,
  status: 2,
  views: 3,
  categoryId: 4,
  featured: 5,
  createdAt: 5,
};

const MODES: Array<{ value: SkResponsiveTableMode; labelAr: string; labelEn: string }> = [
  { value: "auto", labelAr: "تلقائي (auto)", labelEn: "auto" },
  { value: "scroll", labelAr: "تمرير أفقي (scroll)", labelEn: "scroll" },
  { value: "cards", labelAr: "بطاقات (cards)", labelEn: "cards" },
  { value: "collapse", labelAr: "طي الأعمدة (collapse)", labelEn: "collapse" },
];

/**
 * صفحة تجربة `SkResponsiveTable` و `skUseTable`:
 * تتيح تبديل وضع العرض ومنزلق عرض الحاوية لمعاينة Container Queries و ResizeObserver مباشرة.
 */
export const SkResponsiveTableExample: React.FC = () => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";

  const [mode, setMode] = useState<SkResponsiveTableMode>("auto");
  const [sliderWidth, setSliderWidth] = useState<number>(820);
  const [useFullWidth, setUseFullWidth] = useState<boolean>(true);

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
    containerWidth,
    visibleColumns,
    hiddenColumns,
    isCompact,
    expandedRows,
    toggleRowExpanded,
  } = skUseTable<Post>({
    resource: "posts",
    apiUrl: API_URL,
    getHeaders: getAuthHeaders,
    includeTotal: true,
    pagination: { currentPage: 1, pageSize: 5 },
    sorters: { initial: [{ field: "id", order: "asc" }] },
    syncWithLocation: false,
    enableServerFilters: true,
    columns: ["id", "title", "categoryId", "status", "views", "featured", "createdAt"],
    columnPriority: COLUMN_PRIORITY,
    breakpoints: [
      { minWidth: 900, maxColumns: 7 },
      { minWidth: 720, maxColumns: 5 },
      { minWidth: 600, maxColumns: 4 },
      { minWidth: 0, maxColumns: 3 },
    ],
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

  const columns: SkResponsiveColumn<Post>[] = [
    {
      key: "id",
      header: t("posts.fields.id"),
      priority: 1,
      sortable: true,
      render: (row) => (
        <span className="font-mono sk-text-xs text-slate-500 tabular-nums">#{row.id}</span>
      ),
    },
    {
      key: "title",
      header: t("posts.fields.title"),
      priority: 1,
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.title}</span>,
    },
    {
      key: "categoryId",
      header: t("posts.fields.category"),
      priority: 4,
      render: (row) => {
        const cat = categoryMap.get(String(row.categoryId));
        return (
          <span className="sk-text-xs text-slate-600">
            {cat ? (isAr ? cat.title : cat.titleEn) : `#${row.categoryId}`}
          </span>
        );
      },
    },
    {
      key: "status",
      header: t("posts.fields.status"),
      priority: 2,
      render: (row) => (
        <span
          className={`sk-text-xs font-medium ${
            row.status === "published"
              ? "text-emerald-700"
              : row.status === "draft"
              ? "text-amber-700"
              : "text-rose-700"
          }`}
        >
          {t(`status.${row.status}`)}
        </span>
      ),
    },
    {
      key: "views",
      header: t("posts.fields.views"),
      priority: 3,
      align: "end",
      sortable: true,
      render: (row) => (
        <span className="font-mono sk-text-xs text-slate-700 tabular-nums">{row.views}</span>
      ),
    },
    {
      key: "featured",
      header: isAr ? "مميز" : "Featured",
      priority: 5,
      render: (row) => (
        <span className="sk-text-xs text-slate-700">
          {row.featured ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: t("posts.fields.createdAt"),
      priority: 5,
      sortable: true,
      render: (row) => (
        <span className="font-mono sk-text-xs text-slate-500 tabular-nums">{row.createdAt}</span>
      ),
    },
  ];

  return (
    <div className="space-y-3 sm:space-y-4 mx-0 min-w-0 max-w-full">
      <div className="px-2 sm:px-0">
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr
            ? "SkResponsiveTable — الجداول المتجاوبة بالحاوية"
            : "SkResponsiveTable — Container-Responsive Tables"}
        </h1>
        <p className="sk-body-fluid text-slate-600 mt-1 max-w-3xl">
          {isAr
            ? "يستجيب الجدول لعرض حاويته (عبر ResizeObserver و Container Queries) بثلاثة أوضاع: تمرير داخلي، بطاقات مكدسة بـ data-label، أو طي الأعمدة حسب الأولوية مع زر (+/-) ولوحة فلاتر منسدلة."
            : "Adapts to its own container width via ResizeObserver and Container Queries across three modes: inner scroll, stacked data-label cards, or priority-based collapsible rows."}
        </p>
      </div>

      {/* Mode Switcher + Container Width Slider */}
      <div className="border-y border-s-0 border-e-0 sm:border border-slate-200 rounded-none sm:rounded-lg bg-white px-2 py-2 sm:p-3 space-y-2.5 min-w-0 max-w-full">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap max-w-full items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMode(m.value)}
                className={`px-2.5 py-1 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === m.value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {isAr ? m.labelAr : m.labelEn}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 sk-text-xs text-slate-600 tabular-nums">
            <span>
              {isAr ? "عرض الحاوية:" : "Container:"}{" "}
              <strong className="font-mono text-slate-900">{containerWidth}px</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? "الأعمدة الظاهرة:" : "Visible:"}{" "}
              <strong className="font-mono text-slate-900">{visibleColumns.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? "المخفية:" : "Hidden:"}{" "}
              <strong className="font-mono text-slate-900">{hiddenColumns.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? "وضع مدمج:" : "Compact:"}{" "}
              <strong className="text-slate-900">{isCompact ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No"}</strong>
            </span>
          </div>
        </div>

        {/* Container Width Slider */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <label
            htmlFor="container-width-slider"
            className="sk-text-xs font-medium text-slate-700 whitespace-nowrap"
          >
            {isAr ? "تجربة عرض الحاوية:" : "Test container width:"}
          </label>
          <input
            id="container-width-slider"
            type="range"
            min={320}
            max={1050}
            step={10}
            value={useFullWidth ? Math.min(1050, Math.max(320, containerWidth || 820)) : sliderWidth}
            onChange={(e) => {
              setUseFullWidth(false);
              setSliderWidth(Number(e.target.value));
            }}
            className="w-full min-w-0 flex-1 accent-sky-600"
          />
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {[
              { label: "360px", val: 360 },
              { label: "680px", val: 680 },
              { label: "960px", val: 960 },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => {
                  setUseFullWidth(false);
                  setSliderWidth(preset.val);
                }}
                className="px-2.5 py-1 sk-text-xs font-mono border border-slate-200 rounded hover:bg-slate-50 text-slate-700 whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setUseFullWidth(true)}
              className={`px-2.5 py-1 sk-text-xs border rounded whitespace-nowrap ${
                useFullWidth
                  ? "bg-sky-50 border-sky-300 text-sky-800 font-medium"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isAr ? "تلقائي 100%" : "100%"}
            </button>
          </div>
        </div>
      </div>

      {/* Resizable Host Wrapper so the slider tests container queries & ResizeObserver live */}
      <div
        className={`${useFullWidth ? "mx-0 w-full" : "mx-auto"} transition-[width] duration-150`}
        style={{
          width: useFullWidth ? "100%" : `${sliderWidth}px`,
          maxWidth: "100%",
        }}
      >
        <SkResponsiveTable<Post>
          columns={columns}
          data={posts}
          mode={mode}
          edgeToEdgeMobile
          containerRef={containerRef}
          containerWidth={containerWidth}
          visibleColumns={visibleColumns}
          hiddenColumns={hiddenColumns}
          skFilters={skFilters}
          sorters={sorters}
          onSort={toggleSort}
          expandedRows={expandedRows}
          onToggleRow={toggleRowExpanded}
          loading={tableQuery.isLoading}
          isAr={isAr}
          footer={
            <>
              <span className="tabular-nums">
                {isAr
                  ? `إجمالي: ${total} · صفحة ${currentPage} من ${Math.max(pageCount, 1)}`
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
            </>
          }
        />
      </div>

      {/* Short TypeScript Code & CSS Used */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 px-2 sm:px-0">
        <CodeNote
          title="skUseTable + SkResponsiveTable"
          code={`const {
  result, skFilters, containerRef,
  visibleColumns, hiddenColumns, isCompact,
} = skUseTable({
  resource: "posts",
  columns: ["id", "title", "categoryId", "status", "views", "featured", "createdAt"],
  columnPriority: { id: 1, title: 1, status: 2, views: 3, categoryId: 4, featured: 5, createdAt: 5 },
  breakpoints: [
    { minWidth: 900, maxColumns: 7 },
    { minWidth: 720, maxColumns: 5 },
    { minWidth: 600, maxColumns: 4 },
  ],
});

<SkResponsiveTable
  mode="${mode}"
  columns={columns}
  data={result.data}
  containerRef={containerRef}
  visibleColumns={visibleColumns}
  hiddenColumns={hiddenColumns}
  skFilters={skFilters}
/>`}
        />

        <CodeNote
          title="sk-base.css (Container Queries & clamp)"
          code={`.sk-table-container {
  container-type: inline-size;
  container-name: sk-table;
}

.sk-table th, .sk-table td {
  padding-inline: clamp(0.6rem, 1.5cqi, 1rem);
}

@container sk-table (max-width: 599px) {
  .sk-table-container[data-effective-mode="cards"] td::before {
    content: attr(data-label);
  }
}`}
        />
      </div>
    </div>
  );
};
