import React, { useState } from "react";
import { CanAccess, useDelete, useGetLocale, useList, useTranslate } from "@refinedev/core";
import { Trash2 } from "lucide-react";
import type { Post } from "../types";
import { CodeNote } from "./CodeNote";

export const DeleteExample: React.FC = () => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";
  const [confirmId, setConfirmId] = useState<string | number | null>(null);

  const { result, query } = useList<Post>({
    resource: "posts",
    pagination: { pageSize: 8 },
    sorters: [{ field: "id", order: "desc" }],
  });

  const { mutate: deleteOne, mutation } = useDelete();

  const posts = result.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr ? "useDelete — حذف السجلات" : "useDelete — Deleting Records"}
        </h1>
        <p className="sk-text-sm text-slate-600 mt-1">
          {isAr
            ? "ينفذ خطاف useDelete طلب DELETE /api/posts/:id ويزيل العنصر من ذاكرة Refine مع إرسال إشعار نجاح تلقائي."
            : "useDelete sends DELETE /api/posts/:id, invalidates active queries, and triggers a notification automatically."}
        </p>
      </div>

      <div className="border border-slate-200 rounded-lg bg-white divide-y divide-slate-100">
        {query.isLoading ? (
          <div className="p-6 sk-text-sm text-slate-500">
            {isAr ? "جارٍ تحميل السجلات..." : "Loading records..."}
          </div>
        ) : posts.length === 0 ? (
          <div className="p-6 sk-text-sm text-slate-500">
            {isAr ? "لا توجد مقالات حالياً." : "No posts available."}
          </div>
        ) : (
          posts.map((post) => (
            <div
              key={post.id}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50/70 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 sk-text-xs text-slate-500">
                  <span className="font-mono tabular-nums">#{post.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t(`status.${post.status}`)}</span>
                </div>
                <p className="sk-text-sm font-medium text-slate-900 truncate">{post.title}</p>
              </div>

              <CanAccess
                resource="posts"
                action="delete"
                params={{ id: post.id }}
                fallback={
                  <span className="sk-text-xs text-slate-400 whitespace-nowrap">
                    {isAr ? "غير مصرح" : "Restricted"}
                  </span>
                }
              >
                {confirmId === post.id ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() => {
                        deleteOne(
                          { resource: "posts", id: post.id },
                          { onSettled: () => setConfirmId(null) }
                        );
                      }}
                      className="px-3 py-1.5 sk-text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-md whitespace-nowrap"
                    >
                      {isAr ? "تأكيد الحذف" : "Confirm"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="px-3 py-1.5 sk-text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      {isAr ? "إلغاء" : "Cancel"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmId(post.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 sk-text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t("actions.delete")}</span>
                  </button>
                )}
              </CanAccess>
            </div>
          ))
        )}
      </div>

      <CodeNote
        title="useDelete"
        endpoint="DELETE /api/posts/:id"
        code={`const { mutate: deleteOne, mutation } = useDelete();

deleteOne({
  resource: "posts",
  id: post.id,
});`}
      />
    </div>
  );
};
