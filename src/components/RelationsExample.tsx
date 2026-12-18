import React, { useState } from "react";
import {
  useCreate,
  useGetLocale,
  useList,
  useMany,
  useSelect,
} from "@refinedev/core";
import type { Category } from "../types";
import { CodeNote } from "./CodeNote";

export const RelationsExample: React.FC = () => {
  const isAr = useGetLocale()() !== "en";
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("1");
  const [newTitle, setNewTitle] = useState("");

  // 1. useSelect for dropdown options
  const { options, query: selectQuery } = useSelect<Category>({
    resource: "categories",
    optionLabel: (item) => (isAr ? item.title : item.titleEn),
    optionValue: (item) => String(item.id),
  });

  // 2. useMany to fetch specific IDs in a single query (?id=1&id=2)
  const { result: manyResult } = useMany<Category>({
    resource: "categories",
    ids: [1, 2],
  });

  // 3. useList to show all categories
  const { result: allCategories } = useList<Category>({
    resource: "categories",
    pagination: { mode: "off" },
  });

  // 4. useCreate to add a new category
  const { mutate: createCategory, mutation: createMutation } = useCreate<Category>();

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createCategory(
      {
        resource: "categories",
        values: { title: newTitle.trim(), titleEn: newTitle.trim() },
      },
      {
        onSuccess: () => setNewTitle(""),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr ? "useSelect و useMany — ربط العلاقات" : "useSelect & useMany — Relations"}
        </h1>
        <p className="sk-text-sm text-slate-600 mt-1">
          {isAr
            ? "يحوّل useSelect المورد إلى خيارات جاهزة للقوائم المنسدلة، بينما يجلب useMany عدة سجلات دفعة واحدة لتفادي تكرار الطلبات."
            : "useSelect transforms a resource into dropdown options, while useMany batches multiple IDs into a single GET request."}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* useSelect Card */}
        <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
          <div>
            <h2 className="sk-text-sm font-semibold text-slate-900">
              {isAr ? "1. قائمة منسدلة عبر useSelect" : "1. Dropdown via useSelect"}
            </h2>
            <p className="sk-text-xs text-slate-500 mt-0.5">
              {isAr
                ? "الخيارات تُجلب تلقائياً من /api/categories"
                : "Options loaded automatically from /api/categories"}
            </p>
          </div>

          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            disabled={selectQuery.isLoading}
            className="w-full px-3 py-2 sk-text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <p className="sk-text-xs text-slate-600">
            {isAr ? "القيمة المختارة:" : "Selected value:"}{" "}
            <span className="font-mono text-slate-900">{selectedCategoryId}</span>
          </p>

          <form onSubmit={handleAddCategory} className="pt-2 border-t border-slate-100 flex gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isAr ? "أضف تصنيفاً جديداً..." : "Add a new category..."}
              className="flex-1 px-3 py-1.5 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-3 py-1.5 sk-text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {isAr ? "إضافة" : "Add"}
            </button>
          </form>
        </div>

        {/* useMany Card */}
        <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
          <div>
            <h2 className="sk-text-sm font-semibold text-slate-900">
              {isAr ? "2. جلب متعدد دفعة واحدة عبر useMany" : "2. Batched Lookup via useMany"}
            </h2>
            <p className="sk-text-xs text-slate-500 mt-0.5">
              {isAr
                ? "يطلب ids: [1, 2] في طلب واحد ?id=1&id=2"
                : "Requests ids: [1, 2] in one query ?id=1&id=2"}
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {(manyResult.data ?? []).map((cat) => (
              <div key={cat.id} className="px-3.5 py-2.5 flex items-center justify-between sk-text-sm">
                <span className="font-medium text-slate-800">{isAr ? cat.title : cat.titleEn}</span>
                <span className="font-mono sk-text-xs text-slate-500 tabular-nums">#{cat.id}</span>
              </div>
            ))}
          </div>

          <p className="sk-text-xs text-slate-500 tabular-nums">
            {isAr
              ? `إجمالي التصنيفات في الخادم: ${(allCategories.data ?? []).length}`
              : `Total categories on server: ${(allCategories.data ?? []).length}`}
          </p>
        </div>
      </div>

      <CodeNote
        title="useSelect + useMany"
        endpoint="GET /api/categories?id=1&id=2"
        code={`const { options } = useSelect({
  resource: "categories",
  optionLabel: "title",
  optionValue: "id",
});

const { result } = useMany({
  resource: "categories",
  ids: [1, 2],
});`}
      />
    </div>
  );
};
