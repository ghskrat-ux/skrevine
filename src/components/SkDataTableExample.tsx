/** SkDataTable demo with live 3-role user switcher and skResolveFeatures status panel. */
import React, { useMemo, useState } from "react";
import {
  useGetIdentity,
  useGetLocale,
  useInvalidate,
  useLogin,
  useMany,
  useNotification,
  useTranslate,
} from "@refinedev/core";
import { AlertTriangle, CheckCircle2, Database, Layers, RefreshCw, Shield, XCircle } from "lucide-react";
import { API_URL, platformShareFile, platformStorageAdapter } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";
import {
  SkDataTable,
  type SkFeatureKey,
  type SkFiltersSchema,
  type SkResolvedFeaturesResult,
  type SkResponsiveColumn,
  type SkResponsiveTableMode,
} from "../sk";
import type { Category, DemoRole, Post, UserIdentity } from "../types";
import { CodeNote } from "./CodeNote";

interface LocalCatalogItem {
  id: number;
  avatar: string;
  name: string;
  price: number;
  stock: number;
  status: "active" | "low" | "archived";
  inStock: boolean;
  updatedAt: string;
  docsUrl: string;
}

const LOCAL_CATALOG_DATA: LocalCatalogItem[] = [
  {
    id: 101,
    avatar: "https://picsum.photos/seed/sk101/80/80",
    name: "وحدة معالجة سحابية X1",
    price: 1290.5,
    stock: 24,
    status: "active",
    inStock: true,
    updatedAt: "2026-12-01",
    docsUrl: "https://refine.dev/docs",
  },
  {
    id: 102,
    avatar: "https://picsum.photos/seed/sk102/80/80",
    name: "موزع شبكة ذكي Pro",
    price: 445,
    stock: 4,
    status: "low",
    inStock: true,
    updatedAt: "2026-12-04",
    docsUrl: "https://capacitorjs.com/docs",
  },
  {
    id: 103,
    avatar: "https://picsum.photos/seed/sk103/80/80",
    name: "شاشة لمس صناعية 15 بوصة",
    price: 780,
    stock: 0,
    status: "archived",
    inStock: false,
    updatedAt: "2026-11-20",
    docsUrl: "https://react.dev",
  },
  {
    id: 104,
    avatar: "https://picsum.photos/seed/sk104/80/80",
    name: "قارئ باركود لاسلكي",
    price: 185.75,
    stock: 48,
    status: "active",
    inStock: true,
    updatedAt: "2026-12-08",
    docsUrl: "https://vitejs.dev",
  },
  {
    id: 105,
    avatar: "https://picsum.photos/seed/sk105/80/80",
    name: "بطارية احتياطية UPS",
    price: 620,
    stock: 3,
    status: "low",
    inStock: true,
    updatedAt: "2026-12-10",
    docsUrl: "https://tailwindcss.com",
  },
  {
    id: 106,
    avatar: "https://picsum.photos/seed/sk106/80/80",
    name: "حساس حرارة IoT",
    price: 95,
    stock: 112,
    status: "active",
    inStock: true,
    updatedAt: "2026-12-12",
    docsUrl: "https://typescriptlang.org",
  },
];

const LOCAL_FILTER_SCHEMA: SkFiltersSchema = {
  name: { type: "text", operator: "contains" },
  status: {
    type: "select",
    operator: "eq",
    options: [
      { label: "متاح", labelEn: "Active", value: "active" },
      { label: "منخفض", labelEn: "Low", value: "low" },
      { label: "مؤرشف", labelEn: "Archived", value: "archived" },
    ],
  },
  price: { type: "numberRange", operator: "between" },
  inStock: { type: "boolean", operator: "eq" },
};

const DEMO_ROLE_CARDS: Array<{
  role: DemoRole;
  email: string;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}> = [
  {
    role: "admin",
    email: "admin@refine-demo.local",
    labelAr: 'Admin ("*")',
    labelEn: 'Admin ("*")',
    descAr: "صلاحيات كاملة + قراءة/تعديل كل الحقول",
    descEn: "Full permissions + all fields writable",
  },
  {
    role: "editor",
    email: "editor@refine-demo.local",
    labelAr: "Editor (محرر)",
    labelEn: "Editor",
    descAr: "إنشاء وتعديل وتصدير بدون حذف؛ المشاهدات والملاحظات للقراءة فقط",
    descEn: "Create/edit/export, no delete; views/notes read-only",
  },
  {
    role: "readonly",
    email: "readonly@refine-demo.local",
    labelAr: "Read-only (قراءة فقط)",
    labelEn: "Read-only",
    descAr: "عرض فقط بدون إنشاء/تعديل/حذف/تصدير؛ الحقول الحساسة مخفية",
    descEn: "List/show only; sensitive fields hidden",
  },
];

export const SkDataTableExample: React.FC = () => {
  const t = useTranslate();
  const isAr = useGetLocale()() !== "en";
  const { open } = useNotification();
  const invalidate = useInvalidate();
  const { data: identity } = useGetIdentity<UserIdentity>();
  const { mutateAsync: loginAsync, isPending: switchingUser } = useLogin<{
    email: string;
    name: string;
    role: DemoRole;
  }>();

  const [sourceMode, setSourceMode] = useState<"server" | "local">("server");
  const [tableMode, setTableMode] = useState<SkResponsiveTableMode>("auto");
  const [previewWidth, setPreviewWidth] = useState<"100%" | "680px" | "360px">("100%");
  const [includeTotal, setIncludeTotal] = useState<boolean>(true);
  const [simulateError, setSimulateError] = useState<boolean>(false);
  const [resolvedFeatures, setResolvedFeatures] = useState<SkResolvedFeaturesResult | null>(null);

  const activeRole: DemoRole =
    identity?.role === "editor"
      ? "editor"
      : identity?.role === "readonly" || identity?.role === "viewer"
      ? "readonly"
      : "admin";

  const { result: catResult } = useMany<Category>({
    resource: "categories",
    ids: [1, 2, 3, 4],
  });

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    (catResult.data ?? []).forEach((c) => map.set(String(c.id), c));
    return map;
  }, [catResult.data]);

  const handleSwitchRole = async (card: (typeof DEMO_ROLE_CARDS)[number]) => {
    await loginAsync({
      email: card.email,
      name: isAr ? card.labelAr : card.labelEn,
      role: card.role,
    });
    await invalidate({ resource: "posts", invalidates: ["all"] });
    await invalidate({ resource: "categories", invalidates: ["all"] });
  };

  const serverColumns: SkResponsiveColumn<Post>[] = useMemo(
    () => [
      {
        key: "id",
        header: t("posts.fields.id"),
        priority: 1,
        cellType: "text",
      },
      {
        key: "title",
        header: t("posts.fields.title"),
        priority: 1,
        cellType: "text",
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
        cellType: "badge",
        cellOptions: {
          badgeMap: {
            published: { label: "منشور", labelEn: "Published", color: "emerald" },
            draft: { label: "مسودة", labelEn: "Draft", color: "amber" },
            rejected: { label: "مرفوض", labelEn: "Rejected", color: "rose" },
          },
        },
      },
      {
        key: "views",
        header: t("posts.fields.views"),
        priority: 3,
        align: "end",
        cellType: "number",
      },
      {
        key: "featured",
        header: isAr ? "مميز" : "Featured",
        priority: 5,
        cellType: "boolean",
      },
      {
        key: "internalNotes",
        header: isAr ? "ملاحظات داخلية" : "Internal Notes",
        priority: 5,
        sensitive: true,
        cellType: "text",
      },
      {
        key: "createdAt",
        header: t("posts.fields.createdAt"),
        priority: 5,
        cellType: "date",
      },
    ],
    [categoryMap, isAr, t]
  );

  const localColumns: SkResponsiveColumn<LocalCatalogItem>[] = useMemo(
    () => [
      {
        key: "avatar",
        header: isAr ? "الصورة" : "Image",
        priority: 2,
        sortable: false,
        cellType: "image",
        cellOptions: { imageAltField: "name" },
      },
      {
        key: "name",
        header: isAr ? "اسم المنتج" : "Item",
        priority: 1,
        cellType: "text",
      },
      {
        key: "price",
        header: isAr ? "السعر" : "Price",
        priority: 2,
        align: "end",
        cellType: "currency",
        cellOptions: { currency: "USD", locale: isAr ? "ar-SA" : "en-US" },
      },
      {
        key: "stock",
        header: isAr ? "المخزون" : "Stock",
        priority: 3,
        align: "end",
        cellType: "number",
      },
      {
        key: "status",
        header: isAr ? "الحالة" : "Status",
        priority: 2,
        cellType: "badge",
        cellOptions: {
          badgeMap: {
            active: { label: "متاح", labelEn: "Active", color: "emerald" },
            low: { label: "منخفض", labelEn: "Low", color: "amber" },
            archived: { label: "مؤرشف", labelEn: "Archived", color: "slate" },
          },
        },
      },
      {
        key: "inStock",
        header: isAr ? "متوفر" : "Available",
        priority: 4,
        cellType: "boolean",
      },
      {
        key: "updatedAt",
        header: isAr ? "التحديث" : "Updated",
        priority: 5,
        cellType: "date",
      },
      {
        key: "docsUrl",
        header: isAr ? "الرابط" : "Link",
        priority: 5,
        sortable: false,
        cellType: "link",
        cellOptions: { linkLabel: isAr ? "فتح الدليل" : "Docs" },
      },
    ],
    [isAr]
  );

  const primaryActions = (
    <button
      type="button"
      onClick={() =>
        open?.({
          type: "success",
          message: isAr ? "تم تنفيذ الإجراء الرئيسي بنجاح" : "Primary action triggered",
        })
      }
      className="sk-touch-target inline-flex items-center gap-1.5 px-3 py-1.5 sk-text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
    >
      <RefreshCw className="w-3.5 h-3.5" />
      <span>{isAr ? "إجراء سريع" : "Quick Action"}</span>
    </button>
  );

  const featureEntries = resolvedFeatures
    ? (Object.entries(resolvedFeatures.features) as Array<
        [SkFeatureKey, { enabled: boolean; reason: string }]
      >)
    : [];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr
            ? "SkDataTable — البنية المعيارية والصلاحيات والعقد الموحّد"
            : "SkDataTable — Modular, Permission-Gated & Contract-Compliant"}
        </h1>
        <p className="sk-body-fluid text-slate-600 mt-1 max-w-3xl">
          {isAr
            ? "مبني فوق Refine وفق عقد v0.8.0: مغلّفات {ok,data,meta}، ترقيم المؤشر (cursor)، عمليات POST /batch، صلاحيات /auth/me، وتعريف الحقول /resources/:resource."
            : "Built on Refine over contract v0.8.0: {ok,data,meta} envelopes, cursor pagination, POST /batch mutations, /auth/me permissions, and /resources/:resource schema."}
        </p>
      </div>

      {/* Live Demo User Switcher */}
      <div className="border border-slate-200 rounded-lg bg-white p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 sk-text-xs font-semibold text-slate-800">
            <Shield className="w-4 h-4 text-sky-600" />
            <span>
              {isAr
                ? "تبديل المستخدم الحي (يجلب /auth/me و /resources/posts ويعيد حساب الميزات):"
                : "Live User Switcher (fetches /auth/me & /resources/posts and recomputes features):"}
            </span>
          </div>
          <label className="inline-flex items-center gap-1.5 sk-text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeTotal}
              onChange={(e) => setIncludeTotal(e.target.checked)}
              className="rounded border-slate-300 text-sky-600 focus:ring-0"
            />
            <span>{isAr ? "طلب include_total=true" : "Request include_total=true"}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {DEMO_ROLE_CARDS.map((card) => {
            const isCurrent = activeRole === card.role;
            return (
              <button
                key={card.role}
                type="button"
                disabled={switchingUser}
                onClick={() => void handleSwitchRole(card)}
                className={`text-start p-2.5 rounded-lg border transition-colors ${
                  isCurrent
                    ? "border-sky-500 bg-sky-50/70"
                    : "border-slate-200 bg-slate-50/40 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="sk-text-xs font-bold text-slate-900">
                    {isAr ? card.labelAr : card.labelEn}
                  </span>
                  {isCurrent && (
                    <span className="sk-text-xs font-medium text-sky-700">
                      {isAr ? "نشط" : "Active"}
                    </span>
                  )}
                </div>
                <p className="sk-text-xs text-slate-600 mt-1">
                  {isAr ? card.descAr : card.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="border border-slate-200 rounded-lg bg-white p-2 sm:p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2 min-w-0 max-w-full">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <div className="flex flex-wrap max-w-full p-1 bg-slate-100 rounded-lg gap-1">
            <button
              type="button"
              onClick={() => setSourceMode("server")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 sk-text-xs font-medium rounded-md whitespace-nowrap ${
                sourceMode === "server"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Database className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>{isAr ? "خادم Refine (resource)" : "Server (resource)"}</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("local")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 sk-text-xs font-medium rounded-md whitespace-nowrap ${
                sourceMode === "local"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{isAr ? "محلي (columns + data)" : "Local (columns + data)"}</span>
            </button>
          </div>

          <div className="flex flex-wrap max-w-full p-1 bg-slate-100 rounded-lg gap-0.5">
            {(["auto", "scroll", "cards", "collapse"] as SkResponsiveTableMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTableMode(m)}
                className={`px-2 py-1 sk-text-xs font-mono rounded-md whitespace-nowrap ${
                  tableMode === m
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <div className="flex flex-wrap max-w-full p-1 bg-slate-100 rounded-lg gap-0.5">
            {(["100%", "680px", "360px"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPreviewWidth(w)}
                className={`px-2 py-1 sk-text-xs font-mono rounded-md whitespace-nowrap ${
                  previewWidth === w
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSimulateError((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 sk-text-xs font-medium rounded-lg border whitespace-nowrap ${
              simulateError
                ? "bg-rose-50 border-rose-300 text-rose-800"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? "محاكاة خطأ" : "Test Error"}</span>
          </button>
        </div>
      </div>

      {/* Live Preview Container */}
      <div
        className="mx-auto min-w-0 transition-[width] duration-150"
        style={{ width: previewWidth, maxWidth: "100%" }}
      >
        {sourceMode === "server" ? (
          <SkDataTable<Post>
            key="server-table"
            resource="posts"
            apiUrl={API_URL}
            getHeaders={getAuthHeaders}
            includeTotal={includeTotal}
            columns={serverColumns}
            mode={tableMode}
            persistKey="sk_lab_posts_datatable"
            storageAdapter={platformStorageAdapter}
            onExportFile={platformShareFile}
            initialPageSize={5}
            initialSorters={[{ field: "id", order: "asc" }]}
            exportFilename="posts-export"
            error={simulateError ? (isAr ? "تعذر الوصول إلى الخادم (محاكاة)" : "Simulated connection failure") : null}
            onRetry={() => setSimulateError(false)}
            onResolvedFeatures={setResolvedFeatures}
            primaryActions={primaryActions}
            features={{
              sorting: true,
              filters: true,
              pagination: true,
              search: true,
              selection: "multiple",
              columnPicker: true,
              density: true,
              export: ["csv", "xlsx"],
              rowActions: true,
              create: true,
              savedViews: true,
              import: true,
              bulkEdit: true,
            }}
            isAr={isAr}
          />
        ) : (
          <SkDataTable<LocalCatalogItem>
            key="local-table"
            columns={localColumns}
            data={LOCAL_CATALOG_DATA}
            columnFilters={LOCAL_FILTER_SCHEMA}
            mode={tableMode}
            persistKey="sk_lab_local_catalog"
            storageAdapter={platformStorageAdapter}
            onExportFile={platformShareFile}
            initialPageSize={4}
            exportFilename="catalog-export"
            error={simulateError ? (isAr ? "خطأ تجريبي في تحميل القائمة" : "Simulated local error") : null}
            onRetry={() => setSimulateError(false)}
            onResolvedFeatures={setResolvedFeatures}
            primaryActions={primaryActions}
            features={{
              sorting: true,
              filters: true,
              pagination: true,
              search: true,
              selection: "multiple",
              columnPicker: true,
              density: true,
              export: ["csv", "xlsx"],
              rowActions: true,
              create: true,
              savedViews: true,
              import: true,
              bulkEdit: true,
            }}
            isAr={isAr}
          />
        )}
      </div>

      {/* Feature Status Panel from skResolveFeatures */}
      {resolvedFeatures && (
        <div className="border border-slate-200 rounded-lg bg-white p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h2 className="sk-text-xs font-bold text-slate-900">
              {isAr
                ? "لوحة حالة الميزات من skResolveFeatures (requested ∩ permissions ∩ fields):"
                : "Feature Status Panel (skResolveFeatures):"}
            </h2>
            <div className="flex flex-wrap items-center gap-3 sk-text-xs text-slate-600 font-mono">
              <span>readable: {resolvedFeatures.readableFields.length}</span>
              <span>writable: {resolvedFeatures.writableFields.length}</span>
              <span>filterable: {resolvedFeatures.filterableFields.length}</span>
              <span>sortable: {resolvedFeatures.sortableFields.length}</span>
              <span>searchable: {resolvedFeatures.searchableFields.length}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sk-text-xs">
            {featureEntries.map(([key, status]) => (
              <div
                key={key}
                className={`px-2.5 py-2 rounded-md border flex items-center justify-between gap-2 ${
                  status.enabled
                    ? "border-emerald-200 bg-emerald-50/50 text-emerald-900"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono font-semibold truncate">{key}</div>
                  <div className="sk-text-xs opacity-80 font-mono truncate">{status.reason}</div>
                </div>
                {status.enabled ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Usage Snippets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CodeNote
          title={isAr ? "أقل إعداد ممكن (columns + data فقط)" : "Minimal Setup (columns + data)"}
          code={`<SkDataTable
  columns={[
    { key: "name", header: "الاسم", cellType: "text" },
    { key: "price", header: "السعر", cellType: "currency" },
    { key: "status", header: "الحالة", cellType: "badge", cellOptions: { badgeMap } },
  ]}
  data={items}
/>`}
        />

        <CodeNote
          title={isAr ? "الإعداد الكامل مع الصلاحيات والعقد" : "Contract + Permissions + Standalone Hook"}
          code={`import { skUseFilters, SkColumnFilterRow } from "../sk/table";

const filters = skUseFilters({
  columns: { title: { type: "text", operator: "contains" } },
});`}
        />
      </div>
    </div>
  );
};
