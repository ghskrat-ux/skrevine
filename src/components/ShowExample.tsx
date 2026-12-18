import React from "react";
import { useGetLocale, useList, useOne, useShow, useTranslate } from "@refinedev/core";
import type { Category, Post } from "../types";
import { CodeNote } from "./CodeNote";

interface ShowExampleProps {
  selectedId: string | number;
  onChangeId: (id: string | number) => void;
}

export const ShowExample: React.FC<ShowExampleProps> = ({ selectedId, onChangeId }) => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";

  // Populate quick selector with existing posts
  const { result: postsList } = useList<Post>({
    resource: "posts",
    pagination: { pageSize: 20 },
  });

  // 1. Fetch single post via useShow
  const { query, result: post } = useShow<Post>({
    resource: "posts",
    id: selectedId,
  });

  // 2. Fetch related category via useOne
  const { result: category, query: categoryQuery } = useOne<Category>({
    resource: "categories",
    id: post?.categoryId,
    queryOptions: {
      enabled: Boolean(post?.categoryId),
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr ? "useShow و useOne — عرض سجل واحد" : "useShow & useOne — Single Record"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1">
            {isAr
              ? "يجلب useShow تفاصيل المقال المحدد عبر GET /api/posts/:id، ويجلب useOne التصنيف المرتبط به."
              : "useShow loads the selected post from GET /api/posts/:id while useOne resolves its category."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="show-post-select" className="sk-text-xs font-medium text-slate-600 whitespace-nowrap">
            {isAr ? "اختر مقالاً:" : "Select Post:"}
          </label>
          <select
            id="show-post-select"
            value={String(selectedId)}
            onChange={(e) => onChangeId(e.target.value)}
            className="px-3 py-2 sk-text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500 max-w-xs"
          >
            {(postsList.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                #{item.id} — {item.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg bg-white p-6">
        {query.isLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-6 bg-slate-100 rounded w-1/2" />
            <div className="h-4 bg-slate-100 rounded w-1/3" />
            <div className="h-20 bg-slate-100 rounded w-full" />
          </div>
        ) : query.isError || !post ? (
          <p className="sk-text-sm text-rose-600">
            {isAr ? "السجل غير موجود أو تم حذفه." : "Record not found or deleted."}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 sk-text-xs text-slate-500 tabular-nums">
              <span className="font-mono text-slate-700">#{post.id}</span>
              <span aria-hidden="true">·</span>
              <span>
                {t("posts.fields.category")}:{" "}
                <strong className="font-medium text-slate-800">
                  {categoryQuery.isLoading
                    ? "..."
                    : category
                    ? isAr
                      ? category.title
                      : category.titleEn
                    : `#${post.categoryId}`}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t("posts.fields.status")}:{" "}
                <strong className="font-medium text-slate-800">{t(`status.${post.status}`)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t("posts.fields.views")}: <strong className="font-medium text-slate-800">{post.views}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{post.createdAt}</span>
            </div>

            <h2 className="sk-title-xl font-bold text-slate-900">{post.title}</h2>
            <p className="sk-text-sm text-slate-700 leading-relaxed max-w-3xl">{post.content}</p>
          </div>
        )}
      </div>

      <CodeNote
        title="useShow + useOne"
        endpoint={`GET /api/posts/${selectedId}`}
        code={`const { result: post } = useShow({ resource: "posts", id: ${selectedId} });

const { result: category } = useOne({
  resource: "categories",
  id: post?.categoryId,
  queryOptions: { enabled: Boolean(post?.categoryId) },
});`}
      />
    </div>
  );
};
