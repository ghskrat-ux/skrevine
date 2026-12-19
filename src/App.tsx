import React, { useEffect, useState } from "react";
import {
  Refine,
  useGetIdentity,
  useGetLocale,
  useSetLocale,
  useTranslate,
} from "@refinedev/core";
import {
  Bell,
  BookOpen,
  Boxes,
  Edit3,
  Eye,
  Filter,
  GitFork,
  Globe,
  Layers,
  LayoutGrid,
  List,
  Menu,
  PlusSquare,
  Shield,
  Table2,
  Terminal,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { dataProvider } from "./providers/dataProvider";
import { authProvider } from "./providers/authProvider";
import { accessControlProvider } from "./providers/accessControlProvider";
import { NotificationContainer, notificationProvider } from "./providers/notificationProvider";
import { i18nProvider, subscribeLocale } from "./providers/i18nProvider";
import { routerProvider } from "./providers/routerProvider";
import type { RefineElementId, UserIdentity } from "./types";

import { OverviewSection } from "./components/OverviewSection";
import { ListExample } from "./components/ListExample";
import { SkFiltersExample } from "./components/SkFiltersExample";
import { SkResponsiveTableExample } from "./components/SkResponsiveTableExample";
import { SkDataTableExample } from "./components/SkDataTableExample";
import { SkShowcaseExample } from "./components/SkShowcaseExample";
import { ShowExample } from "./components/ShowExample";
import { CreateExample } from "./components/CreateExample";
import { EditExample } from "./components/EditExample";
import { DeleteExample } from "./components/DeleteExample";
import { RelationsExample } from "./components/RelationsExample";
import { CustomExample } from "./components/CustomExample";
import { AuthExample } from "./components/AuthExample";
import { AccessExample } from "./components/AccessExample";
import { NotificationsExample } from "./components/NotificationsExample";
import { I18nExample } from "./components/I18nExample";
import { SkFontScaleControl } from "./sk";

const SIDEBAR_ITEMS: Array<{
  id: RefineElementId;
  navKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", navKey: "nav.overview", icon: Layers },
  { id: "list", navKey: "nav.list", icon: List },
  { id: "skFilters", navKey: "nav.skFilters", icon: Filter },
  { id: "skResponsiveTable", navKey: "nav.skResponsiveTable", icon: Table2 },
  { id: "skDataTable", navKey: "nav.skDataTable", icon: LayoutGrid },
  { id: "skShowcase", navKey: "nav.skShowcase", icon: Boxes },
  { id: "show", navKey: "nav.show", icon: Eye },
  { id: "create", navKey: "nav.create", icon: PlusSquare },
  { id: "edit", navKey: "nav.edit", icon: Edit3 },
  { id: "delete", navKey: "nav.delete", icon: Trash2 },
  { id: "relations", navKey: "nav.relations", icon: GitFork },
  { id: "custom", navKey: "nav.custom", icon: Terminal },
  { id: "auth", navKey: "nav.auth", icon: UserCheck },
  { id: "access", navKey: "nav.access", icon: Shield },
  { id: "notifications", navKey: "nav.notifications", icon: Bell },
  { id: "i18n", navKey: "nav.i18n", icon: Globe },
];

const RefineWorkspace: React.FC = () => {
  const t = useTranslate();
  const getLocale = useGetLocale();
  const setLocale = useSetLocale();
  const { data: identity } = useGetIdentity<UserIdentity>();

  const [locale, setLocalLocale] = useState<"ar" | "en">(
    () => (getLocale() === "en" ? "en" : "ar")
  );
  const [activeSection, setActiveSection] = useState<RefineElementId>("overview");
  const [selectedPostId, setSelectedPostId] = useState<string | number>(1);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    return subscribeLocale((next) => setLocalLocale(next));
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

  const toggleLanguage = () => {
    setLocale(isAr ? "en" : "ar");
  };

  const handleSelectSection = (id: RefineElementId) => {
    setActiveSection(id);
    setDrawerOpen(false);
  };

  return (
    <div className="sk-app-root bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="sk-header sticky top-0 z-30 bg-white border-b border-slate-200 flex items-center justify-between gap-2 sm:gap-4 min-w-0 max-w-full">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={isAr ? "فتح القائمة" : "Open menu"}
            aria-expanded={drawerOpen}
            className="sk-mobile-menu-btn p-1.5 text-slate-700 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              handleSelectSection("overview");
            }}
            className="sk-text-base font-bold tracking-tight text-slate-900 truncate min-w-0"
          >
            {t("app.title")}
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-6 sk-text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleSelectSection("overview")}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === "overview" ? "text-sky-700 font-semibold" : ""
            }`}
          >
            {isAr ? "نظرة عامة" : "Overview"}
          </button>
          <button
            type="button"
            onClick={() => handleSelectSection("list")}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              ["list", "skFilters", "skResponsiveTable", "skDataTable", "skShowcase", "show", "create", "edit", "delete"].includes(
                activeSection
              )
                ? "text-sky-700 font-semibold"
                : ""
            }`}
          >
            {isAr ? "البيانات والجدول" : "CRUD Data"}
          </button>
          <button
            type="button"
            onClick={() => handleSelectSection("auth")}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === "auth" || activeSection === "access"
                ? "text-sky-700 font-semibold"
                : ""
            }`}
          >
            {isAr ? "الهوية والصلاحيات" : "Auth & Access"}
          </button>
          <button
            type="button"
            onClick={() => handleSelectSection("i18n")}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === "i18n" || activeSection === "notifications"
                ? "text-sky-700 font-semibold"
                : ""
            }`}
          >
            {isAr ? "اللغة والتنبيهات" : "i18n & Alerts"}
          </button>
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <SkFontScaleControl />
          <button
            type="button"
            onClick={toggleLanguage}
            className="sk-touch-target min-h-[44px] px-3 py-2 sk-text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isAr ? "English" : "العربية"}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      <div
        className="sk-drawer-backdrop"
        data-open={drawerOpen}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* Main Workspace */}
      <div className="sk-shell flex-1">
        {/* Sidebar: Every Element in Refine + sk Extensions (Drawer on small screens) */}
        <aside
          data-open={drawerOpen}
          className="sk-sidebar bg-white border border-slate-200 rounded-lg p-2 space-y-1 lg:sticky lg:top-16"
        >
          <div className="px-2 py-1.5 flex items-center justify-between sk-text-xs text-slate-500 border-b border-slate-100 mb-1">
            <span className="font-semibold text-slate-700">
              {isAr ? "عناصر إطار Refine" : "Refine Elements"}
            </span>
            <div className="flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={isAr ? "إغلاق القائمة" : "Close menu"}
                className="sk-sidebar-close-btn p-1 text-slate-500 hover:text-slate-800 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md sk-text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-start ${
                    isActive
                      ? "bg-sky-50 text-sky-800 font-semibold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-sky-600" : "text-slate-400"}`} />
                  <span className="truncate">{t(item.navKey)}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 mt-1.5 border-t border-slate-100 px-2 py-1 sk-text-xs text-slate-500">
            <span>{isAr ? "المستخدم:" : "User:"} </span>
            <strong className="text-slate-800 font-medium">
              {identity ? `${identity.name} (${identity.role})` : isAr ? "غير مسجل" : "Guest"}
            </strong>
          </div>
        </aside>

        {/* Active Element Stage */}
        <main
          className={`min-w-0 ${
            activeSection === "skResponsiveTable" ? "px-0" : "px-2 sm:px-0"
          }`}
        >
          {activeSection === "overview" && (
            <OverviewSection onSelectElement={(id) => setActiveSection(id)} />
          )}

          {activeSection === "list" && (
            <ListExample
              onShowPost={(id) => {
                setSelectedPostId(id);
                setActiveSection("show");
              }}
              onEditPost={(id) => {
                setSelectedPostId(id);
                setActiveSection("edit");
              }}
              onCreatePost={() => setActiveSection("create")}
            />
          )}

          {activeSection === "skFilters" && <SkFiltersExample />}

          {activeSection === "skResponsiveTable" && <SkResponsiveTableExample />}

          {activeSection === "skDataTable" && <SkDataTableExample />}
          {activeSection === "skShowcase" && <SkShowcaseExample isAr={isAr} />}

          {activeSection === "show" && (
            <ShowExample
              selectedId={selectedPostId}
              onChangeId={(id) => setSelectedPostId(id)}
            />
          )}

          {activeSection === "create" && (
            <CreateExample
              onCreated={(newId) => {
                setSelectedPostId(newId);
                setActiveSection("list");
              }}
            />
          )}

          {activeSection === "edit" && (
            <EditExample
              selectedId={selectedPostId}
              onChangeId={(id) => setSelectedPostId(id)}
            />
          )}

          {activeSection === "delete" && <DeleteExample />}

          {activeSection === "relations" && <RelationsExample />}

          {activeSection === "custom" && <CustomExample />}

          {activeSection === "auth" && <AuthExample />}

          {activeSection === "access" && <AccessExample />}

          {activeSection === "notifications" && <NotificationsExample />}

          {activeSection === "i18n" && <I18nExample />}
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
        {
          name: "posts",
          list: "/posts",
          create: "/posts/create",
          edit: "/posts/edit/:id",
          show: "/posts/show/:id",
        },
        {
          name: "categories",
          list: "/categories",
        },
      ]}
      options={{
        syncWithLocation: false,
        warnWhenUnsavedChanges: false,
        disableTelemetry: true,
      }}
    >
      <RefineWorkspace />
    </Refine>
  );
}
