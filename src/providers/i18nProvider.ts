import type { I18nProvider } from "@refinedev/core";

const dictionaries: Record<"ar" | "en", Record<string, string>> = {
  ar: {
    "app.title": "مختبر ريفاين",
    "app.subtitle": "دليل تفاعلي بسيط لفهم كل عناصر إطار Refine",
    "nav.overview": "نظرة عامة",
    "nav.list": "useTable — القائمة",
    "nav.skFilters": "skUseTable & skUseFilters",
    "nav.skResponsiveTable": "skResponsiveTable",
    "nav.skDataTable": "skDataTable",
    "nav.show": "useShow — عرض سجل",
    "nav.create": "useCreate — إنشاء",
    "nav.edit": "useUpdate — تعديل",
    "nav.delete": "useDelete — حذف",
    "nav.relations": "useSelect & useMany",
    "nav.custom": "useCustom — طلب مخصص",
    "nav.auth": "authProvider — الهوية",
    "nav.access": "CanAccess — الصلاحيات",
    "nav.notifications": "الإشعارات",
    "nav.i18n": "i18nProvider — اللغات",
    "posts.title": "المقالات",
    "posts.fields.id": "المعرف",
    "posts.fields.title": "العنوان",
    "posts.fields.content": "المحتوى",
    "posts.fields.status": "الحالة",
    "posts.fields.category": "التصنيف",
    "posts.fields.views": "المشاهدات",
    "posts.fields.createdAt": "تاريخ الإنشاء",
    "status.published": "منشور",
    "status.draft": "مسودة",
    "status.rejected": "مرفوض",
    "actions.create": "إنشاء مقال",
    "actions.edit": "تعديل",
    "actions.show": "عرض",
    "actions.delete": "حذف",
    "actions.save": "حفظ التغييرات",
    "actions.reset": "استعادة البيانات الافتراضية",
    "search.placeholder": "ابحث في العنوان أو المحتوى...",
    "filter.all": "الكل",
  },
  en: {
    "app.title": "Refine Lab",
    "app.subtitle": "Simple interactive guide to every core element of Refine",
    "nav.overview": "Overview",
    "nav.list": "useTable — List",
    "nav.skFilters": "skUseTable & skUseFilters",
    "nav.skResponsiveTable": "skResponsiveTable",
    "nav.skDataTable": "skDataTable",
    "nav.show": "useShow — Detail",
    "nav.create": "useCreate — Create",
    "nav.edit": "useUpdate — Edit",
    "nav.delete": "useDelete — Delete",
    "nav.relations": "useSelect & useMany",
    "nav.custom": "useCustom — Custom API",
    "nav.auth": "authProvider — Identity",
    "nav.access": "CanAccess — Permissions",
    "nav.notifications": "Notifications",
    "nav.i18n": "i18nProvider — Locale",
    "posts.title": "Posts",
    "posts.fields.id": "ID",
    "posts.fields.title": "Title",
    "posts.fields.content": "Content",
    "posts.fields.status": "Status",
    "posts.fields.category": "Category",
    "posts.fields.views": "Views",
    "posts.fields.createdAt": "Created",
    "status.published": "Published",
    "status.draft": "Draft",
    "status.rejected": "Rejected",
    "actions.create": "Create Post",
    "actions.edit": "Edit",
    "actions.show": "Show",
    "actions.delete": "Delete",
    "actions.save": "Save Changes",
    "actions.reset": "Reset Sample Data",
    "search.placeholder": "Search title or content...",
    "filter.all": "All",
  },
};

let currentLocale: "ar" | "en" = "ar";
const localeListeners = new Set<(locale: "ar" | "en") => void>();

export function subscribeLocale(listener: (locale: "ar" | "en") => void) {
  localeListeners.add(listener);
  return () => {
    localeListeners.delete(listener);
  };
}

function syncDocumentDirection(locale: "ar" | "en") {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }
}

syncDocumentDirection(currentLocale);

export const i18nProvider: I18nProvider = {
  translate: (key: string, _options?: any, defaultMessage?: string) => {
    return dictionaries[currentLocale][key] ?? defaultMessage ?? key;
  },
  changeLocale: async (lang: string) => {
    currentLocale = lang === "en" ? "en" : "ar";
    syncDocumentDirection(currentLocale);
    localeListeners.forEach((fn) => fn(currentLocale));
  },
  getLocale: () => currentLocale,
};
