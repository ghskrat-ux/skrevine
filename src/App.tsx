/** Main application shell displaying the unified relational table, linked tables, and media lab. */
import React, { useEffect, useState } from "react";
import { Refine, useGetLocale, useInvalidate, useSetLocale } from "@refinedev/core";
import { onAuthStateChanged } from "firebase/auth";
import { Building2, Car, ClipboardList, Database, Layers, LogOut, Menu, Users, Wrench, X } from "lucide-react";
import { auth, logOut } from "./lib/firebase";
import { API_URL } from "./platform";
import { authProvider, getAuthHeaders, setAuthSnapshot } from "./providers/authProvider";
import { accessControlProvider } from "./providers/accessControlProvider";
import { dataProvider } from "./providers/dataProvider";
import { i18nProvider, subscribeLocale } from "./providers/i18nProvider";
import { NotificationContainer, notificationProvider } from "./providers/notificationProvider";
import { routerProvider } from "./providers/routerProvider";
import { SkFontScaleControl, skClearAccess, skClearResourceDefinitionCache, skFetchAccess } from "./sk";
import { AuthScreen } from "./workspace/AuthScreen";
import { MediaToolsPanel } from "./workspace/MediaToolsPanel";
import { RelatedTableView } from "./workspace/RelatedTableView";
import { RoleSwitcher } from "./workspace/RoleSwitcher";
import type { WorkspaceSectionId } from "./workspace/types";
import { UnifiedRecordsView } from "./workspace/UnifiedRecordsView";

const NAV_ITEMS: Array<{
  id: WorkspaceSectionId;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "unified", ar: "الجدول الموحّد (الكل)", en: "Unified Table (All)", icon: Database },
  { id: "workOrders", ar: "أوامر الشغل", en: "Work Orders", icon: ClipboardList },
  { id: "vehicles", ar: "المركبات", en: "Vehicles", icon: Car },
  { id: "customers", ar: "العملاء", en: "Customers", icon: Users },
  { id: "branches", ar: "الفروع", en: "Branches", icon: Building2 },
  { id: "tools", ar: "مختبر العناصر والوسائط", en: "Elements & Media Lab", icon: Wrench },
];

const WorkspaceShell: React.FC = () => {
  const getLocale = useGetLocale();
  const setLocale = useSetLocale();
  const invalidate = useInvalidate();
  const [locale, setLocalLocale] = useState<"ar" | "en">(() => (getLocale() === "en" ? "en" : "ar"));
  const [active, setActive] = useState<WorkspaceSectionId>("unified");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => subscribeLocale((next) => setLocalLocale(next)), []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAuthSnapshot(null, null);
        skClearAccess();
        skClearResourceDefinitionCache();
        setSignedIn(false);
        setUserEmail(null);
        setAuthReady(true);
        return;
      }

      try {
        const token = await user.getIdToken();
        setAuthSnapshot(token, {
          id: user.uid,
          name: user.displayName || user.email || "User",
          email: user.email || "",
          role: "admin",
        });

        const meRes = await fetch(`${API_URL}/auth/me`, { headers: getAuthHeaders() });
        if (meRes.ok) {
          const json = await meRes.json();
          if (json?.ok && json.data) {
            setAuthSnapshot(token, {
              id: json.data.userId,
              name: json.data.name,
              email: json.data.email,
              role: json.data.role,
            });
          }
        }
        skClearResourceDefinitionCache();
        await skFetchAccess({ apiUrl: API_URL, getHeaders: getAuthHeaders, force: true });
        setUserEmail(user.email);
        setSignedIn(true);
      } catch (err) {
        console.error("Failed to initialize authenticated session:", err);
        setSignedIn(false);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const isAr = locale === "ar";
  const selectSection = (id: WorkspaceSectionId) => {
    setActive(id);
    setDrawerOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="sk-text-sm text-slate-600 dark:text-slate-300">
          {isAr ? "جاري التحقق من الجلسة..." : "Checking session..."}
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return <AuthScreen isAr={isAr} onToggleLocale={() => setLocale(isAr ? "en" : "ar")} />;
  }

  return (
    <div className="sk-app-root bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sk-header sticky top-0 z-30 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-4 min-w-0 max-w-full sk-no-print">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={isAr ? "فتح القائمة" : "Open menu"}
            aria-expanded={drawerOpen}
            className="sk-mobile-menu-btn sk-touch-target min-w-[44px] min-h-[44px] p-1.5 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="#unified"
            onClick={(e) => {
              e.preventDefault();
              selectSection("unified");
            }}
            className="inline-flex items-center gap-2 sk-text-base font-bold tracking-tight text-slate-900 dark:text-white truncate min-w-0"
          >
            <Layers className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isAr ? "قاعدة بيانات الصيانة الموحّدة" : "Unified Maintenance DB"}
            </span>
          </a>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <RoleSwitcher
            isAr={isAr}
            onRoleChanged={() => {
              setRefreshKey((k) => k + 1);
              void invalidate({ invalidates: ["all"] });
            }}
          />
          <SkFontScaleControl />
          <button
            type="button"
            onClick={() => setLocale(isAr ? "en" : "ar")}
            className="sk-touch-target min-h-[44px] px-3 py-2 sk-text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isAr ? "English" : "العربية"}
          </button>
          <button
            type="button"
            onClick={() => void logOut()}
            title={userEmail || (isAr ? "تسجيل الخروج" : "Sign out")}
            aria-label={isAr ? "تسجيل الخروج" : "Sign out"}
            className="sk-touch-target min-w-[44px] min-h-[44px] inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div
        className="sk-drawer-backdrop"
        data-open={drawerOpen}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <div className="sk-shell flex-1">
        <aside
          data-open={drawerOpen}
          className="sk-sidebar bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-lg p-2 space-y-1 lg:sticky lg:top-16 sk-no-print"
        >
          <div className="px-2 py-1.5 flex items-center justify-between sk-text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {isAr ? "الجداول والعناصر" : "Tables & Elements"}
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={isAr ? "إغلاق القائمة" : "Close menu"}
              className="sk-sidebar-close-btn sk-touch-target min-w-[44px] min-h-[44px] p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`sk-touch-target min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-md sk-text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-start ${
                    isActive
                      ? "bg-sky-50 dark:bg-sky-950 text-sky-900 dark:text-sky-100 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-sky-600 dark:text-sky-400" : "text-slate-400 dark:text-slate-500"}`} />
                  <span className="truncate">{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <main className="min-w-0 px-2 sm:px-0">
          {active === "unified" && <UnifiedRecordsView isAr={isAr} refreshKey={refreshKey} />}
          {active === "workOrders" && (
            <RelatedTableView
              resource="work_orders"
              title={isAr ? "جدول أوامر الشغل" : "Work Orders Table"}
              subtitle={isAr ? "مرتبط بالمركبات والعملاء والفروع مع جميع حقول الوسائط." : "Linked to vehicles, customers, and branches with media fields."}
              createLabel={isAr ? "إضافة أمر شغل" : "Add work order"}
              isAr={isAr}
              refreshKey={refreshKey}
            />
          )}
          {active === "vehicles" && (
            <RelatedTableView
              resource="vehicles"
              title={isAr ? "جدول المركبات" : "Vehicles Table"}
              subtitle={isAr ? "مرتبط بالعملاء (customerId) مع صور المركبات وأرقام VIN." : "Linked to customers with photos and ISO 3779 VINs."}
              createLabel={isAr ? "إضافة مركبة" : "Add vehicle"}
              isAr={isAr}
              refreshKey={refreshKey}
            />
          )}
          {active === "customers" && (
            <RelatedTableView
              resource="customers"
              title={isAr ? "جدول العملاء" : "Customers Table"}
              subtitle={isAr ? "مرتبط بالفروع مع أزرار الاتصال والواتساب والرسائل والبريد." : "Linked to branches with call, SMS, WhatsApp, and email actions."}
              createLabel={isAr ? "إضافة عميل" : "Add customer"}
              isAr={isAr}
              refreshKey={refreshKey}
            />
          )}
          {active === "branches" && (
            <RelatedTableView
              resource="branches"
              title={isAr ? "جدول الفروع" : "Branches Table"}
              subtitle={isAr ? "الفروع الرئيسية مع إحداثيات الموقع الجغرافي (GPS)." : "Workshop branches with GPS location coordinates."}
              createLabel={isAr ? "إضافة فرع" : "Add branch"}
              isAr={isAr}
              refreshKey={refreshKey}
            />
          )}
          {active === "tools" && <MediaToolsPanel isAr={isAr} />}
        </main>
      </div>

      <NotificationContainer />
    </div>
  );
};

export default function App() {
  return (
    <Refine
      dataProvider={dataProvider}
      authProvider={authProvider}
      accessControlProvider={accessControlProvider}
      notificationProvider={notificationProvider}
      i18nProvider={i18nProvider}
      routerProvider={routerProvider}
      resources={[
        { name: "records", list: "/records" },
        { name: "workOrders", list: "/workOrders" },
        { name: "vehicles", list: "/vehicles" },
        { name: "customers", list: "/customers" },
        { name: "branches", list: "/branches" },
      ]}
      options={{ syncWithLocation: false, warnWhenUnsavedChanges: false, disableTelemetry: true }}
    >
      <WorkspaceShell />
    </Refine>
  );
}
