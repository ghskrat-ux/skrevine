import React, { useMemo, useState } from "react";
import {
  CanAccess,
  useDelete,
  useGetLocale,
  useMany,
  useTable,
  useTranslate,
} from "@refinedev/core";
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { Category, Post } from "../types";
import { CodeNote } from "./CodeNote";

interface ListExampleProps {
  onShowPost: (id: string | number) => void;
  onEditPost: (id: string | number) => void;
  onCreatePost: () => void;
}

export const ListExample: React.FC<ListExampleProps> = ({
  onShowPost,
  onEditPost,
  onCreatePost,
}) => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const {
    tableQuery,
    result,
    currentPage,
    setCurrentPage,
    pageCount,
    sorters,
    setSorters,
    setFilters,
  } = useTable<Post>({
    resource: "posts",
    pagination: { currentPage: 1, pageSize: 5 },
    sorters: { initial: [{ field: "id", order: "desc" }] },
    syncWithLocation: false,
  });

  const posts = Array.isArray(result.data) ? result.data : [];
  const total = result.total ?? 0;

  // Fetch related categories in one batched request via useMany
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

  const { mutate: deletePost, mutation: deleteMutation } = useDelete();

  const applyFilters = (nextSearch: string, nextStatus: string) => {
    const filters: Array<{ field: string; operator: "eq" | "contains"; value: string }> = [];
    if (nextSearch.trim()) {
      filters.push({ field: "q", operator: "contains", value: nextSearch.trim() });
    }
    if (nextStatus !== "all") {
      filters.push({ field: "status", operator: "eq", value: nextStatus });
    }
    setFilters(filters, "replace");
    setCurrentPage(1);
  };

  const handleSearchChange = (val: string) => {
    setSearchText(val);
    applyFilters(val, statusFilter);
  };

  const handleStatusChange = (val: string) => {
    setStatusFilter(val);
    applyFilters(searchText, val);
  };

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

  const statusLabel = (status: Post["status"]) => {
    if (status === "published") return t("status.published");
    if (status === "draft") return t("status.draft");
    return t("status.rejected");
  };

  const statusTextColor = (status: Post["status"]) => {
    if (status === "published") return "text-emerald-700";
    if (status === "draft") return "text-amber-700";
    return "text-rose-700";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr ? "useTable — عرض القائمة والبحث والترتيب" : "useTable — List, Search, Sort & Pagination"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1">
            {isAr
              ? "يقرأ البيانات من GET /api/posts ويرسل معاملات الصفحات والفلترة والترتيب تلقائياً، كما يستخدم useMany لجلب أسماء التصنيفات."
              : "Reads from GET /api/posts with automatic pagination, sorting, and filtering, plus useMany for category names."}
          </p>
        </div>

        <CanAccess resource="posts" action="create">
          <button
            type="button"
            onClick={onCreatePost}
            className="inline-flex items-center gap-2 px-4 py-2 sk-text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t("actions.create")}</span>
          </button>
        </CanAccess>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t("search.placeholder")}
            className="w-full ps-9 pe-3 py-2 sk-text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(["all", "published", "draft", "rejected"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => handleStatusChange(status)}
              className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {status === "all" ? t("filter.all") : t(`status.${status}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Data Table */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full sk-text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 sk-text-xs font-semibold">
                <th className="py-3 px-4 text-start">
                  <button
                    type="button"
                    onClick={() => toggleSort("id")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    <span>{t("posts.fields.id")}</span>
                    {renderSortIcon("id")}
                  </button>
                </th>
                <th className="py-3 px-4 text-start">
                  <button
                    type="button"
                    onClick={() => toggleSort("title")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    <span>{t("posts.fields.title")}</span>
                    {renderSortIcon("title")}
                  </button>
                </th>
                <th className="py-3 px-4 text-start whitespace-nowrap">{t("posts.fields.category")}</th>
                <th className="py-3 px-4 text-start whitespace-nowrap">{t("posts.fields.status")}</th>
                <th className="py-3 px-4 text-end">
                  <button
                    type="button"
                    onClick={() => toggleSort("views")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    <span>{t("posts.fields.views")}</span>
                    {renderSortIcon("views")}
                  </button>
                </th>
                <th className="py-3 px-4 text-end whitespace-nowrap">
                  {isAr ? "الإجراءات" : "Actions"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableQuery.isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="h-11">
                    <td className="px-4 py-3" colSpan={6}>
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-full" />
                    </td>
                  </tr>
                ))
              ) : tableQuery.isError ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center sk-text-sm text-rose-600">
                    {isAr ? "تعذر تحميل البيانات من السيرفر." : "Failed to load data from server."}
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center space-y-3">
                    <p className="sk-text-sm text-slate-500">
                      {isAr ? "لا توجد مقالات مطابقة لخيارات البحث الحالية." : "No matching posts found."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchText("");
                        setStatusFilter("all");
                        setFilters([], "replace");
                      }}
                      className="px-3 py-1.5 sk-text-xs font-medium text-sky-700 border border-sky-200 rounded-md hover:bg-sky-50"
                    >
                      {isAr ? "مسح الفلاتر" : "Clear Filters"}
                    </button>
                  </td>
                </tr>
              ) : (
                posts.map((post) => {
                  const cat = categoryMap.get(String(post.categoryId));
                  return (
                    <tr key={post.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono sk-text-xs text-slate-500 tabular-nums">
                        #{post.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 max-w-xs truncate">
                        {post.title}
                      </td>
                      <td className="py-3 px-4 text-slate-600 sk-text-xs whitespace-nowrap">
                        {cat ? (isAr ? cat.title : cat.titleEn) : `#${post.categoryId}`}
                      </td>
                      <td className={`py-3 px-4 sk-text-xs font-medium whitespace-nowrap ${statusTextColor(post.status)}`}>
                        {statusLabel(post.status)}
                      </td>
                      <td className="py-3 px-4 text-end font-mono sk-text-xs text-slate-700 tabular-nums">
                        {post.views}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onShowPost(post.id)}
                            className="p-1.5 text-slate-500 hover:text-sky-600 rounded hover:bg-sky-50 transition-colors"
                            title={t("actions.show")}
                            aria-label={t("actions.show")}
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <CanAccess resource="posts" action="edit" params={{ id: post.id }}>
                            <button
                              type="button"
                              onClick={() => onEditPost(post.id)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors"
                              title={t("actions.edit")}
                              aria-label={t("actions.edit")}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </CanAccess>

                          <CanAccess resource="posts" action="delete" params={{ id: post.id }}>
                            <button
                              type="button"
                              disabled={deleteMutation.isPending}
                              onClick={() =>
                                deletePost({
                                  resource: "posts",
                                  id: post.id,
                                })
                              }
                              className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors disabled:opacity-50"
                              title={t("actions.delete")}
                              aria-label={t("actions.delete")}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </CanAccess>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50 sk-text-xs text-slate-600">
          <span className="tabular-nums">
            {isAr
              ? `إجمالي السجلات: ${total} · صفحة ${currentPage} من ${Math.max(pageCount, 1)}`
              : `Total: ${total} · Page ${currentPage} of ${Math.max(pageCount, 1)}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              {isAr ? "السابق" : "Previous"}
            </button>
            <button
              type="button"
              disabled={currentPage >= pageCount}
              onClick={() => setCurrentPage((p) => p + 1)}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              {isAr ? "التالي" : "Next"}
            </button>
          </div>
        </div>
      </div>

      <CodeNote
        title="useTable + useMany"
        endpoint="GET /api/posts?_start=0&_end=5&_sort=id&_order=desc"
        code={`const { result, currentPage, setCurrentPage, setFilters, setSorters } = useTable({
  resource: "posts",
  pagination: { pageSize: 5 },
  sorters: { initial: [{ field: "id", order: "desc" }] },
});

// جلب أسماء التصنيفات المرتبطة دفعة واحدة
const { result: categories } = useMany({
  resource: "categories",
  ids: result.data.map((p) => p.categoryId),
});`}
      />
    </div>
  );
};
