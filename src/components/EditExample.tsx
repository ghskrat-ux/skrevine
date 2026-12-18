import React, { useEffect, useState } from "react";
import {
  CanAccess,
  useForm,
  useGetLocale,
  useList,
  useSelect,
  useTranslate,
} from "@refinedev/core";
import type { HttpError } from "@refinedev/core";
import type { Category, Post } from "../types";
import { CodeNote } from "./CodeNote";

interface EditExampleProps {
  selectedId: string | number;
  onChangeId: (id: string | number) => void;
}

export const EditExample: React.FC<EditExampleProps> = ({ selectedId, onChangeId }) => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";

  const { result: postsList } = useList<Post>({
    resource: "posts",
    pagination: { pageSize: 20 },
  });

  const { options: categoryOptions } = useSelect<Category>({
    resource: "categories",
    optionLabel: (item) => (isAr ? item.title : item.titleEn),
    optionValue: (item) => String(item.id),
  });

  const { query, formLoading, onFinish } = useForm<Post, HttpError, Partial<Post>>({
    resource: "posts",
    action: "edit",
    id: selectedId,
    redirect: false,
  });

  const record = query?.data?.data;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<Post["status"]>("published");
  const [categoryId, setCategoryId] = useState<string | number>(1);
  const [views, setViews] = useState<number>(0);

  useEffect(() => {
    if (record) {
      setTitle(record.title ?? "");
      setContent(record.content ?? "");
      setStatus(record.status ?? "published");
      setCategoryId(record.categoryId ?? 1);
      setViews(record.views ?? 0);
    }
  }, [record]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onFinish({
      title: title.trim(),
      content: content.trim(),
      status,
      categoryId,
      views,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr ? "useForm (edit) / useUpdate — تعديل سجل" : "useForm (edit) — Update Record"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1">
            {isAr
              ? "يجلب السجل الحالي أولاً عبر GET /api/posts/:id ثم يرسل التعديلات عبر PATCH /api/posts/:id."
              : "Loads the existing record via GET /api/posts/:id and persists edits via PATCH /api/posts/:id."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="edit-post-select" className="sk-text-xs font-medium text-slate-600 whitespace-nowrap">
            {isAr ? "المقال المراد تعديله:" : "Post to edit:"}
          </label>
          <select
            id="edit-post-select"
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

      <CanAccess
        resource="posts"
        action="edit"
        params={{ id: selectedId }}
        fallback={
          <div className="border border-amber-200 bg-amber-50 rounded-lg p-5 sk-text-sm text-amber-900">
            {isAr
              ? "دورك الحالي (viewer) لا يملك صلاحية التعديل. بدّل الدور إلى (admin) لتجربة التعديل."
              : "Your current role (viewer) cannot edit posts. Switch to admin to test updates."}
          </div>
        }
      >
        <form
          onSubmit={handleSubmit}
          className="border border-slate-200 rounded-lg bg-white p-6 space-y-4 max-w-2xl"
        >
          {query?.isLoading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-9 bg-slate-100 rounded" />
              <div className="h-20 bg-slate-100 rounded" />
              <div className="h-9 bg-slate-100 rounded" />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="edit-title" className="block sk-text-xs font-semibold text-slate-700">
                  {t("posts.fields.title")}
                </label>
                <input
                  id="edit-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-content" className="block sk-text-xs font-semibold text-slate-700">
                  {t("posts.fields.content")}
                </label>
                <textarea
                  id="edit-content"
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="edit-category" className="block sk-text-xs font-semibold text-slate-700">
                    {t("posts.fields.category")}
                  </label>
                  <select
                    id="edit-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="w-full px-3 py-2 sk-text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  >
                    {categoryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="edit-status" className="block sk-text-xs font-semibold text-slate-700">
                    {t("posts.fields.status")}
                  </label>
                  <select
                    id="edit-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Post["status"])}
                    className="w-full px-3 py-2 sk-text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  >
                    <option value="published">{t("status.published")}</option>
                    <option value="draft">{t("status.draft")}</option>
                    <option value="rejected">{t("status.rejected")}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="edit-views" className="block sk-text-xs font-semibold text-slate-700">
                    {t("posts.fields.views")}
                  </label>
                  <input
                    id="edit-views"
                    type="number"
                    min={0}
                    value={views}
                    onChange={(e) => setViews(Number(e.target.value))}
                    className="w-full px-3 py-2 sk-text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 sk-text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {formLoading
                    ? isAr
                      ? "جارٍ التحديث..."
                      : "Updating..."
                    : t("actions.save")}
                </button>
              </div>
            </>
          )}
        </form>
      </CanAccess>

      <CodeNote
        title="useForm (action: edit)"
        endpoint={`PATCH /api/posts/${selectedId}`}
        code={`const { query, formLoading, onFinish } = useForm({
  resource: "posts",
  action: "edit",
  id: ${selectedId},
  redirect: false,
});

await onFinish({ title, content, status, categoryId, views });`}
      />
    </div>
  );
};
