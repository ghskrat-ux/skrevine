import React from "react";
import {
  CanAccess,
  useCan,
  useGetIdentity,
  useGetLocale,
  useLogin,
} from "@refinedev/core";
import { Check, Lock } from "lucide-react";
import type { UserIdentity } from "../types";
import { CodeNote } from "./CodeNote";

export const AccessExample: React.FC = () => {
  const isAr = useGetLocale()() !== "en";
  const { data: identity } = useGetIdentity<UserIdentity>();
  const { mutate: login, isPending } = useLogin<{
    email: string;
    name: string;
    role: "admin" | "viewer";
  }>();

  const currentRole = identity?.role ?? "guest";

  const canList = useCan({
    resource: "posts",
    action: "list",
    params: { role: currentRole },
  });
  const canCreate = useCan({
    resource: "posts",
    action: "create",
    params: { role: currentRole },
  });
  const canEdit = useCan({
    resource: "posts",
    action: "edit",
    params: { role: currentRole },
  });
  const canDelete = useCan({
    resource: "posts",
    action: "delete",
    params: { role: currentRole },
  });

  const switchRole = (role: "admin" | "viewer") => {
    login({
      email: `${role}@refine-demo.local`,
      name: role === "admin" ? (isAr ? "سارة المنصور" : "Sarah Admin") : isAr ? "أحمد الزائر" : "Sam Viewer",
      role,
    });
  };

  const rows = [
    { action: "list", label: isAr ? "قراءة القائمة (list)" : "List posts", query: canList },
    { action: "create", label: isAr ? "إنشاء مقال (create)" : "Create post", query: canCreate },
    { action: "edit", label: isAr ? "تعديل مقال (edit)" : "Edit post", query: canEdit },
    { action: "delete", label: isAr ? "حذف مقال (delete)" : "Delete post", query: canDelete },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="sk-title-xl font-bold text-slate-900">
            {isAr ? "CanAccess و useCan — التحكم في الصلاحيات" : "CanAccess & useCan — Access Control"}
          </h1>
          <p className="sk-text-sm text-slate-600 mt-1">
            {isAr
              ? "بدّل بين دور Admin و Viewer لمشاهدة استجابة مكون <CanAccess> وخطاف useCan فوراً في كامل التطبيق."
              : "Switch between Admin and Viewer roles to watch <CanAccess> and useCan respond across the app."}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            disabled={isPending}
            onClick={() => switchRole("admin")}
            className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              currentRole === "admin"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Admin
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => switchRole("viewer")}
            className={`px-3 py-1.5 sk-text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              currentRole === "viewer"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Viewer
          </button>
        </div>
      </div>

      {/* Live Permission Matrix */}
      <div className="border border-slate-200 rounded-lg bg-white divide-y divide-slate-100">
        {rows.map((row) => {
          const allowed = row.query.data?.can;
          const reason = row.query.data?.reason;
          return (
            <div key={row.action} className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <p className="sk-text-sm font-medium text-slate-900">{row.label}</p>
                {!allowed && reason && (
                  <p className="sk-text-xs text-slate-500 mt-0.5">{reason}</p>
                )}
              </div>
              <span
                className={`inline-flex items-center gap-1.5 sk-text-xs font-medium whitespace-nowrap ${
                  allowed ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {allowed ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{allowed ? (isAr ? "مسموح" : "Allowed") : isAr ? "ممنوع" : "Denied"}</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Live <CanAccess> Component Preview */}
      <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-3">
        <h2 className="sk-text-sm font-semibold text-slate-900">
          {isAr ? "تجربة مكون <CanAccess> المباشرة" : "Live <CanAccess> Component Preview"}
        </h2>
        <CanAccess
          resource="posts"
          action="delete"
          params={{ role: currentRole }}
          fallback={
            <p className="sk-text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
              {isAr
                ? "محتوى fallback: تم إخفاء زر الحذف الحساس لأن دورك الحالي هو Viewer."
                : "Fallback rendered: Sensitive delete button is hidden for Viewer role."}
            </p>
          }
        >
          <div className="flex items-center justify-between gap-4 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
            <span className="sk-text-sm text-emerald-900">
              {isAr
                ? "تم تمرير الصلاحية! يظهر هذا العنصر فقط لدور Admin."
                : "Access granted! This protected element renders only for Admin."}
            </span>
          </div>
        </CanAccess>
      </div>

      <CodeNote
        title="<CanAccess> + useCan"
        code={`<CanAccess
  resource="posts"
  action="delete"
  fallback={<p>غير مصرح لك بالحذف</p>}
>
  <DeleteButton />
</CanAccess>`}
      />
    </div>
  );
};
