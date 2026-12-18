import React, { useEffect, useState } from "react";
import type { NotificationProvider, OpenNotificationParams } from "@refinedev/core";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastItem = OpenNotificationParams & { id: string };

type Listener = (toasts: ToastItem[]) => void;

let currentToasts: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((fn) => fn([...currentToasts]));
}

export const notificationProvider: NotificationProvider = {
  open: (params) => {
    const key = params.key ?? `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextItem: ToastItem = { ...params, key, id: key };
    currentToasts = [
      ...currentToasts.filter((t) => t.key !== key),
      nextItem,
    ];
    emit();

    window.setTimeout(() => {
      notificationProvider.close(key);
    }, 3600);
  },
  close: (key) => {
    currentToasts = currentToasts.filter((t) => t.key !== key);
    emit();
  },
};

export const NotificationContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>(currentToasts);

  useEffect(() => {
    const handler: Listener = (items) => setToasts(items);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.type === "error";
        const isSuccess = toast.type === "success";
        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm text-slate-900"
          >
            {isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="sk-text-sm font-medium text-slate-900">{toast.message}</p>
              {toast.description && (
                <p className="sk-text-xs text-slate-500 mt-0.5">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => notificationProvider.close(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-1 rounded"
              aria-label="إغلاق الإشعار"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
