/** Minimal Arabic/English Google Sign-In screen protecting the workshop database workspace. */
import React, { useCallback, useState } from "react";
import { Layers, LogIn } from "lucide-react";
import { signInWithGoogle } from "../lib/firebase";

export interface AuthScreenProps {
  isAr: boolean;
  onToggleLocale: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ isAr, onToggleLocale }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setError(
        isAr
          ? "تعذّر تسجيل الدخول بحساب Google. يرجى المحاولة مرة أخرى."
          : "Could not sign in with Google. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }, [isAr]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="sk-text-lg font-bold text-slate-900 dark:text-white">
                {isAr ? "نظام الصيانة الموحّد" : "Unified Maintenance System"}
              </h1>
              <p className="sk-text-xs text-slate-600 dark:text-slate-300">
                {isAr ? "سجّل دخولك للوصول إلى الجداول والبيانات" : "Sign in to access your records and tables"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLocale}
            className="sk-touch-target min-h-[44px] px-3 py-1.5 sk-text-xs font-medium text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors shrink-0"
          >
            {isAr ? "English" : "العربية"}
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950 px-3 py-2.5 sk-text-xs text-rose-800 dark:text-rose-100">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSignIn()}
          className="sk-touch-target w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-200 dark:text-slate-900 sk-text-sm font-semibold transition-colors disabled:opacity-60"
        >
          <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {busy
              ? isAr ? "جاري تسجيل الدخول..." : "Signing in..."
              : isAr ? "تسجيل الدخول عبر Google" : "Sign in with Google"}
          </span>
        </button>
      </div>
    </div>
  );
};
