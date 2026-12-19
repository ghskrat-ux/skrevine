/**
 * Shell component for image crop/rotate prior to upload.
 * Full interactive implementation deferred pending decision on `react-easy-crop` (v6.2.5, MIT, ~282KB unpacked).
 */
import React from "react";
import { useTranslate } from "@refinedev/core";
import { Crop } from "lucide-react";
import type { SkImageCropperProps } from "./types";

export const SkImageCropper: React.FC<SkImageCropperProps> = ({
  label,
  value,
  isAr = true,
  aspect,
}) => {
  const t = useTranslate();
  const title = label ?? t("sk.imageTools.crop", undefined, isAr ? "اقتصاص وتدوير الصورة" : "Crop & rotate image");

  return (
    <div
      role="region"
      aria-label={title}
      className="flex flex-col gap-1.5 p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 sk-text-xs text-slate-700 dark:text-slate-200"
    >
      <div className="inline-flex items-center gap-2 font-medium">
        <Crop className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p className="text-slate-600 dark:text-slate-400">
        {isAr
          ? "واجهة مبدئية مسجّلة في الإطار — التنفيذ الكامل للاقتصاص والتدوير مؤجّل (مقترح: react-easy-crop)."
          : "Registered interface shell — full interactive crop/rotate is deferred (proposed: react-easy-crop)."}
      </p>
      {aspect && (
        <span className="font-mono text-slate-500">aspect: {aspect.toFixed(2)}</span>
      )}
      {Boolean(value) && (
        <span className="text-emerald-700 dark:text-emerald-400">
          {isAr ? "تم تمرير صورة أصلية للواجهة." : "Original image value attached."}
        </span>
      )}
    </div>
  );
};
