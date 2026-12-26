/** Compact RBAC role switcher to verify server-enforced permissions and sensitive field masking. */
import React, { useCallback, useState } from "react";
import { useGetIdentity, useLogin } from "@refinedev/core";
import { Shield } from "lucide-react";
import type { DemoRole, UserIdentity } from "../types";

export interface RoleSwitcherProps {
  isAr: boolean;
  onRoleChanged?: () => void;
}

export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({ isAr, onRoleChanged }) => {
  const { data: identity } = useGetIdentity<UserIdentity>();
  const { mutateAsync: login } = useLogin();
  const [busy, setBusy] = useState(false);

  const handleChange = useCallback(
    async (e: React.ChangeEvent<HTMLSelectElement>) => {
      const role = e.target.value as DemoRole;
      setBusy(true);
      try {
        await login({ role });
        onRoleChanged?.();
      } finally {
        setBusy(false);
      }
    },
    [login, onRoleChanged]
  );

  return (
    <label className="inline-flex items-center gap-1.5 sk-text-xs text-slate-700 dark:text-slate-200 shrink-0">
      <Shield className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
      <select
        value={identity?.role ?? "admin"}
        disabled={busy}
        onChange={(e) => void handleChange(e)}
        aria-label={isAr ? "تبديل الدور لاختبار الصلاحيات" : "Switch role to test permissions"}
        className="sk-touch-target sk-focus-ring min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 sk-text-xs font-medium"
      >
        <option value="admin">{isAr ? "مدير (كامل)" : "Admin (Full)"}</option>
        <option value="editor">{isAr ? "محرر (بلا حذف)" : "Editor (No delete)"}</option>
        <option value="readonly">{isAr ? "قارئ (قراءة فقط)" : "Read-only"}</option>
      </select>
    </label>
  );
};
