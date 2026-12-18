import React from "react";
import { useGetLocale, useSetLocale, useTranslate } from "@refinedev/core";
import { Languages } from "lucide-react";
import { CodeNote } from "./CodeNote";

export const I18nExample: React.FC = () => {
  const t = useTranslate();
  const getLocale = useGetLocale();
  const setLocale = useSetLocale();
  const locale = getLocale() === "en" ? "en" : "ar";
  const isAr = locale === "ar";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr ? "i18nProvider — تعدد اللغات" : "i18nProvider — Localization"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1">
            {isAr
              ? "يوفّر خطافات useTranslate و useSetLocale و useGetLocale لترجمة النصوص وتغيير اتجاه الصفحة تلقائياً."
              : "Provides useTranslate, useSetLocale, and useGetLocale to translate labels and flip RTL/LTR direction."}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setLocale("ar")}
            className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              isAr ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            العربية (RTL)
          </button>
          <button
            type="button"
            onClick={() => setLocale("en")}
            className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              !isAr ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            English (LTR)
          </button>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
        <div className="flex items-center gap-2 sk-text-xs text-slate-500">
          <Languages className="w-4 h-4 text-sky-600" />
          <span>
            {isAr ? "اللغة النشطة حالياً:" : "Active locale:"}{" "}
            <strong className="font-mono text-slate-900">{locale}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
            <span dir="ltr" className="block sk-text-xs font-mono text-slate-500">
              t("posts.title")
            </span>
            <span className="sk-text-sm font-semibold text-slate-900 mt-1 block">
              {t("posts.title")}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
            <span dir="ltr" className="block sk-text-xs font-mono text-slate-500">
              t("status.published")
            </span>
            <span className="sk-text-sm font-semibold text-slate-900 mt-1 block">
              {t("status.published")}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
            <span dir="ltr" className="block sk-text-xs font-mono text-slate-500">
              t("actions.create")
            </span>
            <span className="sk-text-sm font-semibold text-slate-900 mt-1 block">
              {t("actions.create")}
            </span>
          </div>
        </div>
      </div>

      <CodeNote
        title="useTranslate + useSetLocale + useGetLocale"
        code={`const t = useTranslate();
const locale = useGetLocale()();
const setLocale = useSetLocale();

// تغيير اللغة:
setLocale(locale === "ar" ? "en" : "ar");
// ترجمة مفتاح:
<span>{t("posts.title")}</span>`}
      />
    </div>
  );
};
