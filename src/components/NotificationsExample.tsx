import React, { useState } from "react";
import { useGetLocale, useNotification } from "@refinedev/core";
import { Bell } from "lucide-react";
import { CodeNote } from "./CodeNote";

export const NotificationsExample: React.FC = () => {
  const isAr = useGetLocale()() !== "en";
  const { open } = useNotification();
  const [message, setMessage] = useState(
    isAr ? "تمت مزامنة البيانات مع السيرفر" : "Data synced with server"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sk-title-xl font-bold text-slate-900">
          {isAr ? "notificationProvider & useNotification — الإشعارات" : "notificationProvider — Alerts"}
        </h1>
        <p className="sk-text-sm text-slate-600 mt-1">
          {isAr
            ? "يربط بين عمليات Refine وواجهة التنبيهات. يظهر تلقائياً عند الإنشاء أو التعديل أو الحذف، أو يدوياً عبر useNotification."
            : "Connects Refine mutations to your toast UI automatically, or manually via useNotification."}
        </p>
      </div>

      <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4 max-w-2xl">
        <div className="space-y-1.5">
          <label htmlFor="notif-msg" className="block sk-text-xs font-semibold text-slate-700">
            {isAr ? "نص الإشعار التجريبي" : "Notification Message"}
          </label>
          <input
            id="notif-msg"
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 sk-text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              open?.({
                type: "success",
                message: message || (isAr ? "عملية ناجحة" : "Success"),
                description: isAr ? "إشعار نجاح من نوع success" : "Success notification example",
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 sk-text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{isAr ? "إرسال إشعار نجاح" : "Trigger Success"}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              open?.({
                type: "error",
                message: isAr ? "حدث خطأ أثناء الاتصال" : "Connection error",
                description: isAr ? "إشعار خطأ من نوع error" : "Error notification example",
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 sk-text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{isAr ? "إرسال إشعار خطأ" : "Trigger Error"}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              open?.({
                type: "progress",
                message: isAr ? "معلومة أو عملية قيد التنفيذ" : "Processing request",
                description: "Refine notificationProvider",
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 sk-text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{isAr ? "إشعار معلوماتي" : "Trigger Info"}</span>
          </button>
        </div>
      </div>

      <CodeNote
        title="useNotification"
        code={`const { open } = useNotification();

open({
  type: "success",
  message: "تم الحفظ بنجاح",
  description: "تم تحديث السجل في قاعدة البيانات",
});`}
      />
    </div>
  );
};
