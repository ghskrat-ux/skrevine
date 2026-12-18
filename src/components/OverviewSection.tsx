import React, { useEffect, useState } from "react";
import { useGetLocale, useInvalidate, useNotification } from "@refinedev/core";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { getRecentHttpTraces, subscribeHttpTraces, type HttpTrace } from "../providers/dataProvider";
import { API_URL } from "../platform";
import type { RefineElementId } from "../types";
import { CodeNote } from "./CodeNote";

interface OverviewSectionProps {
  onSelectElement: (id: RefineElementId) => void;
}

const ELEMENT_CARDS: Array<{
  id: RefineElementId;
  name: string;
  arTitle: string;
  enTitle: string;
  arDesc: string;
  enDesc: string;
}> = [
  {
    id: "list",
    name: "useTable",
    arTitle: "عرض الجدول والبحث والترتيب",
    enTitle: "Table, Search, Sort & Pagination",
    arDesc: "يربط الجدول مباشرة مع السيرفر لإدارة الصفحات والفلترة والترتيب تلقائياً.",
    enDesc: "Connects tables to the server for automatic pagination, sorting, and filtering.",
  },
  {
    id: "skFilters",
    name: "skUseTable & skUseFilters",
    arTitle: "فلاتر الأعمدة المشتقة (المطوّرة)",
    enTitle: "Derived Column Filters",
    arDesc: "يضيف مربعات فلترة تحت كل عمود بكل الأنواع تلقائياً من JSON السيرفر أو يدوياً.",
    enDesc: "Renders per-column filters under headers via server JSON detection or manual schema.",
  },
  {
    id: "skResponsiveTable",
    name: "SkResponsiveTable",
    arTitle: "الجدول المتجاوب بالحاوية",
    enTitle: "Container-Responsive Table",
    arDesc: "يدعم أوضاع scroll و cards و collapse مع ResizeObserver و Container Queries.",
    enDesc: "Supports scroll, cards, and collapse modes using ResizeObserver & Container Queries.",
  },
  {
    id: "skDataTable",
    name: "SkDataTable",
    arTitle: "الجدول الشامل الجاهز للتطبيقات",
    enTitle: "Full-Featured Reusable DataTable",
    arDesc: "غلاف متكامل يجمع الفلاتر والتخصيص والعروض المحفوظة والتحديد والتصدير وجاهزية الموبايل.",
    enDesc: "All-in-one table with features prop, cellType, savedViews, selection, export, and mobile bar.",
  },
  {
    id: "show",
    name: "useShow & useOne",
    arTitle: "عرض تفاصيل سجل واحد",
    enTitle: "Single Record Detail",
    arDesc: "يجلب بيانات سجل محدد من الخادم مع إمكانية جلب السجل المرتبط به.",
    enDesc: "Fetches one record by ID alongside related entities.",
  },
  {
    id: "create",
    name: "useCreate & useForm",
    arTitle: "إنشاء سجل جديد",
    enTitle: "Create New Record",
    arDesc: "يرسل بيانات النموذج إلى POST /api/posts ويحدث القائمة تلقائياً.",
    enDesc: "Sends form payload to POST /api/posts and invalidates cached lists.",
  },
  {
    id: "edit",
    name: "useUpdate & useForm",
    arTitle: "تعديل سجل موجود",
    enTitle: "Edit Existing Record",
    arDesc: "يحمل بيانات السجل ثم يرسل التعديلات عبر PATCH /api/posts/:id.",
    enDesc: "Preloads the record and persists updates via PATCH /api/posts/:id.",
  },
  {
    id: "delete",
    name: "useDelete",
    arTitle: "حذف سجل",
    enTitle: "Delete Record",
    arDesc: "ينفذ طلب DELETE /api/posts/:id ويزيل العنصر من الواجهة مع إشعار فوري.",
    enDesc: "Executes DELETE /api/posts/:id and updates cached lists with notification.",
  },
  {
    id: "relations",
    name: "useSelect & useMany",
    arTitle: "ربط العلاقات بين الموارد",
    enTitle: "Relational Data Hooks",
    arDesc: "يبني القوائم المنسدلة عبر useSelect ويجلب عدة سجلات دفعة واحدة عبر useMany.",
    enDesc: "Populates dropdowns with useSelect and batches relation lookups with useMany.",
  },
  {
    id: "custom",
    name: "useCustom",
    arTitle: "استدعاء نقاط نهاية مخصصة",
    enTitle: "Custom API Endpoints",
    arDesc: "يسمح بقراءة مسارات خارج نمط CRUD القياسي مثل /api/stats.",
    enDesc: "Queries non-CRUD endpoints such as /api/stats through the dataProvider.",
  },
  {
    id: "auth",
    name: "authProvider",
    arTitle: "إدارة الهوية وتسجيل الدخول",
    enTitle: "Authentication & Identity",
    arDesc: "يوفر useLogin و useLogout و useGetIdentity للتحقق من جلسة المستخدم.",
    enDesc: "Powers useLogin, useLogout, and useGetIdentity against /api/auth/login.",
  },
  {
    id: "access",
    name: "CanAccess & useCan",
    arTitle: "التحكم في الصلاحيات",
    enTitle: "Role-Based Access Control",
    arDesc: "يتحقق من قدرة المستخدم على تنفيذ إجراء معين وإظهار أو إخفاء العناصر.",
    enDesc: "Guards buttons and views dynamically based on user role permissions.",
  },
  {
    id: "notifications",
    name: "notificationProvider",
    arTitle: "نظام الإشعارات الموحد",
    enTitle: "Unified Notifications",
    arDesc: "يعرض تنبيهات النجاح والخطأ من جميع خطافات Refine أو عبر useNotification.",
    enDesc: "Displays feedback alerts automatically on mutations or manually via hook.",
  },
  {
    id: "i18n",
    name: "i18nProvider",
    arTitle: "تعدد اللغات واتجاه الواجهة",
    enTitle: "Internationalization (i18n)",
    arDesc: "يدير الترجمة وتبديل اللغة بين العربية والإنجليزية عبر useTranslate.",
    enDesc: "Manages translations and locale switching via useTranslate and useSetLocale.",
  },
];

export const OverviewSection: React.FC<OverviewSectionProps> = ({ onSelectElement }) => {
  const locale = useGetLocale()() === "en" ? "en" : "ar";
  const isAr = locale === "ar";
  const invalidate = useInvalidate();
  const { open } = useNotification();
  const [traces, setTraces] = useState<HttpTrace[]>(() => getRecentHttpTraces());
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    return subscribeHttpTraces(() => {
      setTraces(getRecentHttpTraces());
    });
  }, []);

  const handleResetData = async () => {
    setResetting(true);
    try {
      await fetch(`${API_URL}/reset`, { method: "POST" });
      await invalidate({
        resource: "posts",
        invalidates: ["all"],
      });
      await invalidate({
        resource: "categories",
        invalidates: ["all"],
      });
      open?.({
        type: "success",
        message: isAr ? "تمت استعادة البيانات الافتراضية" : "Sample data restored",
      });
    } finally {
      setResetting(false);
    }
  };

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="sk-title-2xl font-bold text-slate-900 tracking-tight">
            {isAr ? "كيف يعمل إطار العمل Refine؟" : "How Refine Works"}
          </h1>
          <p className="sk-text-base text-slate-600 leading-relaxed">
            {isAr
              ? "Refine إطار عمل headless لـ React يربط واجهتك بأي خادم REST عبر مزودات (Providers) وخطافات (Hooks) جاهزة. كل مثال هنا يتصل فعلياً بخادم Express بسيط."
              : "Refine is a headless React framework that connects your UI to any REST server using clean Providers and Hooks. Every example below runs against a live Express server."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetData}
          disabled={resetting}
          className="inline-flex items-center gap-2 px-4 py-2 sk-text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{isAr ? "استعادة بيانات الخادم" : "Reset Server Data"}</span>
        </button>
      </div>

      {/* 1. Architecture Blueprint */}
      <section className="space-y-3">
        <h2 className="sk-text-base font-semibold text-slate-900">
          {isAr ? "01. البنية الأساسية لمكون <Refine />" : "01. Core <Refine /> Architecture"}
        </h2>
        <CodeNote
          title="<Refine /> Root Configuration"
          endpoint="/api"
          code={`<Refine
  dataProvider={dataProvider("/api")}      // يربط طلبات CRUD بخادم Express
  authProvider={authProvider}              // تسجيل الدخول والهوية
  accessControlProvider={accessControl}    // صلاحيات الأدوار (admin / viewer)
  notificationProvider={notifications}     // التنبيهات الفورية
  i18nProvider={i18nProvider}              // الترجمة وتغيير اللغة
  resources={[
    { name: "posts" },
    { name: "categories" }
  ]}
>
  <App />
</Refine>`}
        />
      </section>

      {/* 2. Interactive Elements Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="sk-text-base font-semibold text-slate-900">
            {isAr ? "02. عناصر الإطار التفاعلية (اختر عنصراً لتجربته)" : "02. Interactive Framework Elements"}
          </h2>
          <span className="sk-text-xs text-slate-500 tabular-nums">
            {isAr ? `${ELEMENT_CARDS.length} عناصر` : `${ELEMENT_CARDS.length} elements`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ELEMENT_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectElement(card.id)}
              className="group text-start p-4 rounded-lg border border-slate-200 bg-white hover:border-sky-500 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="sk-text-xs font-mono font-semibold text-sky-700">
                    {card.name}
                  </span>
                  <ArrowIcon className="w-4 h-4 text-slate-400 group-hover:text-sky-600 transition-colors shrink-0" />
                </div>
                <h3 className="sk-text-sm font-semibold text-slate-900">
                  {isAr ? card.arTitle : card.enTitle}
                </h3>
                <p className="sk-text-xs text-slate-600 leading-relaxed">
                  {isAr ? card.arDesc : card.enDesc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Recent Real HTTP Requests to Express */}
      <section className="space-y-3">
        <h2 className="sk-text-base font-semibold text-slate-900">
          {isAr ? "03. آخر طلبات HTTP التي أرسلها Refine للخادم" : "03. Recent HTTP Requests Sent to Express"}
        </h2>
        <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
          {traces.length === 0 ? (
            <div className="p-6 text-center sk-text-sm text-slate-500">
              {isAr
                ? "افتح أي مثال مثل useTable أو useCreate لمشاهدة الطلبات الفعلية المرسلة إلى خادم Express."
                : "Open any element example like useTable or useCreate to inspect live requests sent to Express."}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {traces.map((t) => (
                <div
                  key={t.id}
                  dir="ltr"
                  className="px-4 py-2.5 flex items-center justify-between gap-4 sk-text-xs font-mono"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-semibold text-slate-900 w-14 shrink-0">{t.method}</span>
                    <span className="text-slate-600 truncate">{t.url}</span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-500 shrink-0 tabular-nums">
                    <span>{t.status}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
