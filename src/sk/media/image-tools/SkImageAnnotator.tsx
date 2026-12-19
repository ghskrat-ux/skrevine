/**
 * Shell component for canvas-based image annotation (arrows, circles, text) preserving the original.
 * Full interactive canvas drawing is deferred to keep scope focused; interface and registry entry are ready.
 */
import React from "react";
import { useTranslate } from "@refinedev/core";
import { PenTool } from "lucide-react";
import type { SkImageAnnotatorProps } from "./types";

export const SkImageAnnotator: React.FC<SkImageAnnotatorProps> = ({
  label,
  value,
  preserveOriginal = true,
  isAr = true,
}) => {
  const t = useTranslate();
  const title = label ?? t("sk.imageTools.annotate", undefined, isAr ? "تعليم على الصورة (أسهم/دوائر/نص)" : "Annotate image (arrows/circles/text)");

  return (
    <div
      role="region"
      aria-label={title}
      className="flex flex-col gap-1.5 p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 sk-text-xs text-slate-700 dark:text-slate-200"
    >
      <div className="inline-flex items-center gap-2 font-medium">
        <PenTool className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p className="text-slate-600 dark:text-slate-400">
        {isAr
          ? "واجهة مبدئية مسجّلة في الإطار — الرسم الكامل عبر Canvas مع حفظ الأصل مؤجّل."
          : "Registered interface shell — full Canvas annotation preserving the original is deferred."}
      </p>
      <span className="font-mono text-slate-500">
        preserveOriginal: {String(preserveOriginal)}
      </span>
      {Boolean(value) && (
        <span className="text-emerald-700 dark:text-emerald-400">
          {isAr ? "تم تمرير صورة أصلية للواجهة." : "Original image value attached."}
        </span>
      )}
    </div>
  );
};
