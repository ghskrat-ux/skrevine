import React, { useState } from "react";
import {
  useGetIdentity,
  useGetLocale,
  useIsAuthenticated,
  useLogin,
  useLogout,
  usePermissions,
} from "@refinedev/core";
import { LogIn, LogOut, ShieldCheck, User } from "lucide-react";
import type { UserIdentity } from "../types";
import { CodeNote } from "./CodeNote";

export const AuthExample: React.FC = () => {
  const isAr = useGetLocale()() !== "en";
  const { data: authData } = useIsAuthenticated();
  const { data: identity } = useGetIdentity<UserIdentity>();
  const { data: permissions } = usePermissions<string>({});
  const { mutate: login, isPending: loggingIn } = useLogin<{
    email: string;
    name: string;
    role: "admin" | "viewer";
  }>();
  const { mutate: logout, isPending: loggingOut } = useLogout();

  const [customName, setCustomName] = useState("");

  const isAuthenticated = Boolean(authData?.authenticated);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr ? "authProvider — المصادقة وهوية المستخدم" : "authProvider — Auth & Identity"}
        </h1>
        <p className="sk-text-sm text-slate-600 mt-1">
          {isAr
            ? "يدير تسجيل الدخول والخروج وجلب بيانات المستخدم الحالي وصلاحياته عبر خطافات useLogin و useLogout و useGetIdentity."
            : "Manages login, logout, current user identity, and permissions using useLogin, useLogout, and useGetIdentity."}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Current Identity Card */}
        <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="sk-text-sm font-semibold text-slate-900">
              {isAr ? "حالة الجلسة الحالية" : "Current Session State"}
            </h2>
            <span
              className={`sk-text-xs font-medium ${
                isAuthenticated ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              {isAuthenticated
                ? isAr
                  ? "مسجل الدخول"
                  : "Authenticated"
                : isAr
                ? "غير مسجل"
                : "Signed Out"}
            </span>
          </div>

          {isAuthenticated && identity ? (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <p className="sk-text-sm font-semibold text-slate-900">{identity.name}</p>
                  <p dir="ltr" className="sk-text-xs text-slate-500 font-mono">
                    {identity.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 sk-text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                <span>
                  {isAr ? "الدور (usePermissions):" : "Role (usePermissions):"}{" "}
                  <strong className="font-mono text-slate-900">{String(permissions)}</strong>
                </span>
              </div>

              <button
                type="button"
                disabled={loggingOut}
                onClick={() => logout()}
                className="inline-flex items-center gap-2 px-4 py-2 sk-text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? "تسجيل الخروج (useLogout)" : "Sign Out (useLogout)"}</span>
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-100 sk-text-sm text-slate-500">
              {isAr
                ? "لا توجد جلسة نشطة الآن. اختر حساباً من البطاقة المجاورة لتسجيل الدخول."
                : "No active session. Choose a demo account from the adjacent card to sign in."}
            </div>
          )}
        </div>

        {/* Login Switcher Card */}
        <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
          <h2 className="sk-text-sm font-semibold text-slate-900">
            {isAr ? "تسجيل الدخول السريع (useLogin)" : "Quick Sign In (useLogin)"}
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="auth-name" className="block sk-text-xs font-medium text-slate-600">
              {isAr ? "اسم مخصص (اختياري)" : "Custom display name (optional)"}
            </label>
            <input
              id="auth-name"
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={isAr ? "مثال: خالد العتيبي" : "e.g. Alex Morgan"}
              className="w-full px-3 py-2 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              disabled={loggingIn}
              onClick={() =>
                login({
                  email: "admin@refine-demo.local",
                  name: customName.trim() || (isAr ? "سارة المنصور" : "Sarah Admin"),
                  role: "admin",
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 sk-text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isAr ? "دخول كـ Admin (كامل الصلاحيات)" : "Sign in as Admin"}</span>
            </button>

            <button
              type="button"
              disabled={loggingIn}
              onClick={() =>
                login({
                  email: "viewer@refine-demo.local",
                  name: customName.trim() || (isAr ? "أحمد الزائر" : "Sam Viewer"),
                  role: "viewer",
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 sk-text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isAr ? "دخول كـ Viewer (قراءة فقط)" : "Sign in as Viewer"}</span>
            </button>
          </div>
        </div>
      </div>

      <CodeNote
        title="useIsAuthenticated + useGetIdentity + useLogin + useLogout"
        endpoint="POST /api/auth/login"
        code={`const { data: auth } = useIsAuthenticated();
const { data: user } = useGetIdentity();
const { mutate: login } = useLogin();
const { mutate: logout } = useLogout();

login({ email: "admin@refine-demo.local", role: "admin" });`}
      />
    </div>
  );
};
