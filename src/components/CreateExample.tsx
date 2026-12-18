import React, { useState } from "react";
import {
  CanAccess,
  useForm,
  useGetLocale,
  useSelect,
  useTranslate,
} from "@refinedev/core";
import type { HttpError } from "@refinedev/core";
import type { Category, Post } from "../types";
import { CodeNote } from "./CodeNote";

interface CreateExampleProps {
  onCreated: (newId: string | number) => void;
}

export const CreateExample: React.FC<CreateExampleProps> = ({ onCreated }) => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<Post["status"]>("published");
  const [categoryId, setCategoryId] = useState<number>(1);
  const [views, setViews] = useState<number>(10);

  const { options: categoryOptions } = useSelect<Category>({
    resource: "categories",
    optionLabel: (item) => (isAr ? item.title : item.titleEn),
    optionValue: (item) => String(item.id),
  });

  const { formLoading, onFinish } = useForm<Post, HttpError, Partial<Post>>({
    resource: "posts",
    action: "create",
    redirect: false,
    onMutationSuccess: (data) => {
      setTitle("");
      setContent("");
      if (data?.data?.id) {
        onCreated(data.data.id);
      }
    },
  });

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
      <div>
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr ? "useForm (create) / useCreate — إنشاء سجل" : "useForm (create) — Create Record"}
        </h1>
        <p className="sk-text-sm text-slate-600 mt-1">
          {isAr
            ? "يرسل البيانات عبر POST /api/posts، ويجلب قائمة التصنيفات عبر useSelect، ويحدث الجداول تلقائياً."
            : "Submits POST /api/posts, loads categories with useSelect, and invalidates cached lists automatically."}
        </p>
      </div>

      <CanAccess
        resource="posts"
        action="create"
        fallback={
          <div className="border border-amber-200 bg-amber-50 rounded-lg p-5 sk-text-sm text-amber-900">
            {isAr
              ? "دورك الحالي (viewer) لا يملك صلاحية إنشاء مقال. بدّل الدور إلى (admin) من قسم الصلاحيات لتجربة النموذج."
              : "Your current role (viewer) cannot create posts. Switch to admin in Access Control to test creation."}
          </div>
        }
      >
        <form
          onSubmit={handleSubmit}
          className="border border-slate-200 rounded-lg bg-white p-6 space-y-4 max-w-2xl"
        >
          <div className="space-y-1.5">
            <label htmlFor="create-title" className="block sk-text-xs font-semibold text-slate-700">
              {t("posts.fields.title")}
            </label>
            <input
              id="create-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? "مثال: تجربة خطاف useForm في ريفاين" : "e.g. Trying useForm in Refine"}
              className="w-full px-3 py-2 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="create-content" className="block sk-text-xs font-semibold text-slate-700">
              {t("posts.fields.content")}
            </label>
            <textarea
              id="create-content"
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={isAr ? "اكتب وصفاً مختصراً للمقال..." : "Write a short summary..."}
              className="w-full px-3 py-2 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="create-category" className="block sk-text-xs font-semibold text-slate-700">
                {t("posts.fields.category")}
              </label>
              <select
                id="create-category"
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
              <label htmlFor="create-status" className="block sk-text-xs font-semibold text-slate-700">
                {t("posts.fields.status")}
              </label>
              <select
                id="create-status"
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
              <label htmlFor="create-views" className="block sk-text-xs font-semibold text-slate-700">
                {t("posts.fields.views")}
              </label>
              <input
                id="create-views"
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
                  ? "جارٍ الحفظ..."
                  : "Saving..."
                : t("actions.create")}
            </button>
          </div>
        </form>
      </CanAccess>

      <CodeNote
        title="useForm (action: create)"
        endpoint="POST /api/posts"
        code={`const { formLoading, onFinish } = useForm({
  resource: "posts",
  action: "create",
  redirect: false,
});

// عند إرسال النموذج:
await onFinish({ title, content, status, categoryId, views });`}
      />
    </div>
  );
};
