import React from "react";
import { useApiUrl, useCustom, useGetLocale } from "@refinedev/core";
import { RefreshCw } from "lucide-react";
import type { StatsResponse } from "../types";
import { CodeNote } from "./CodeNote";

export const CustomExample: React.FC = () => {
  const isAr = useGetLocale()() !== "en";
  const apiUrl = useApiUrl();

  const { result, query } = useCustom<StatsResponse>({
    url: `${apiUrl}/stats`,
    method: "get",
  });

  const stats = result.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr ? "useCustom — طلبات الخادم المخصصة" : "useCustom — Custom Server Endpoints"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1">
            {isAr
              ? "يستخدم عندما يكون لديك نقطة نهاية مخصصة لا تتبع CRUD مثل /api/stats مع الاستفادة من التخزين المؤقت في Refine."
              : "Used for non-CRUD endpoints like /api/stats while keeping React Query caching and invalidation."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 sk-text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${query.isFetching ? "animate-spin" : ""}`} />
          <span>{isAr ? "تحديث الإحصاءات" : "Refetch Stats"}</span>
        </button>
      </div>

      {query.isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-1">
            <span className="sk-text-xs text-slate-500">{isAr ? "إجمالي المقالات" : "Total Posts"}</span>
            <p className="sk-title-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats?.totalPosts ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-1">
            <span className="sk-text-xs text-slate-500">{isAr ? "مقالات منشورة" : "Published"}</span>
            <p className="sk-title-2xl font-bold font-mono tabular-nums text-emerald-700">
              {stats?.publishedCount ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-1">
            <span className="sk-text-xs text-slate-500">{isAr ? "مسودات" : "Drafts"}</span>
            <p className="sk-title-2xl font-bold font-mono tabular-nums text-amber-700">
              {stats?.draftCount ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-1">
            <span className="sk-text-xs text-slate-500">{isAr ? "إجمالي المشاهدات" : "Total Views"}</span>
            <p className="sk-title-2xl font-bold font-mono tabular-nums text-sky-700">
              {stats?.totalViews ?? 0}
            </p>
          </div>
        </div>
      )}

      <CodeNote
        title="useCustom + useApiUrl"
        endpoint="GET /api/stats"
        code={`const apiUrl = useApiUrl();

const { result, query } = useCustom<StatsResponse>({
  url: \`\${apiUrl}/stats\`,
  method: "get",
});`}
      />
    </div>
  );
};
