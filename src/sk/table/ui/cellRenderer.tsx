/** Automatic cell renderer supporting standard and lazy media cell types. */
import React from "react";
import { MapPin } from "lucide-react";
import { SkMediaCell, skFormatCoords, skIsMediaFieldType, skParseLocationValue, skSafeMapUrl } from "../../media";
import type { SkBadgeColor, SkResponsiveColumn } from "../core/types";

const BADGE_CLASSES: Record<SkBadgeColor, string> = {
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  rose: "bg-rose-50 text-rose-800 border-rose-200",
  sky: "bg-sky-50 text-sky-800 border-sky-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};


export function renderSkCell<TData extends Record<string, any>>(
  col: SkResponsiveColumn<TData>,
  row: TData,
  isAr = true
): React.ReactNode {
  if (col.render) {
    return col.render(row);
  }

  const raw = row[col.key];
  if (raw === undefined || raw === null || raw === "") {
    return <span className="text-slate-400">—</span>;
  }

  const opts = col.cellOptions ?? {};
  const locale = opts.locale ?? (isAr ? "ar-SA" : "en-US");

  switch (col.cellType) {
    case "number": {
      const num = Number(raw);
      return (
        <span className="font-mono sk-text-xs text-slate-800 tabular-nums">
          {Number.isFinite(num) ? new Intl.NumberFormat(locale).format(num) : String(raw)}
        </span>
      );
    }

    case "currency": {
      const num = Number(raw);
      const currency = opts.currency ?? "USD";
      const formatted = Number.isFinite(num)
        ? new Intl.NumberFormat(locale, {
            style: "currency",
            currency,
            maximumFractionDigits: 2,
          }).format(num)
        : String(raw);
      return (
        <span className="font-mono sk-text-xs font-medium text-slate-900 tabular-nums">
          {formatted}
        </span>
      );
    }

    case "date": {
      const d = new Date(String(raw));
      const text = Number.isNaN(d.getTime()) ? String(raw) : d.toISOString().slice(0, 10);
      return (
        <span className="font-mono sk-text-xs text-slate-600 tabular-nums whitespace-nowrap">
          {text}
        </span>
      );
    }

    case "badge": {
      const key = String(raw);
      const entry = opts.badgeMap?.[key];
      const color = entry?.color ?? "slate";
      const label = entry
        ? isAr
          ? entry.label ?? key
          : entry.labelEn ?? entry.label ?? key
        : key;
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 sk-text-xs font-medium rounded border whitespace-nowrap ${BADGE_CLASSES[color]}`}
        >
          {label}
        </span>
      );
    }

    case "boolean": {
      const val = Boolean(raw);
      const label = val
        ? opts.trueLabel ?? (isAr ? "نعم" : "Yes")
        : opts.falseLabel ?? (isAr ? "لا" : "No");
      return (
        <span className={`sk-text-xs font-medium ${val ? "text-emerald-700" : "text-slate-500"}`}>
          {label}
        </span>
      );
    }

    case "link": {
      const rawStr = String(raw);
      const href = opts.hrefPrefix ? `${opts.hrefPrefix}${rawStr}` : rawStr;
      const safeHref = /^https?:\/\/|^\//i.test(href) ? href : "#";
      return (
        <a
          href={safeHref}
          target={safeHref.startsWith("http") ? "_blank" : undefined}
          rel={safeHref.startsWith("http") ? "noopener noreferrer" : undefined}
          className="sk-text-xs font-medium text-sky-700 hover:underline whitespace-nowrap"
        >
          {opts.linkLabel ?? rawStr}
        </a>
      );
    }

    case "location": {
      const loc = skParseLocationValue(raw);
      if (!loc) return <span className="text-slate-400">—</span>;
      const mapUrl = skSafeMapUrl(loc);
      const label = skFormatCoords(loc, 4);
      const acc = loc.accuracy > 0 ? `±${Math.round(loc.accuracy)}${isAr ? "م" : "m"}` : "";
      const content = (
        <span className="inline-flex items-center gap-1 font-mono sk-text-xs tabular-nums whitespace-nowrap" dir="ltr">
          <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span>{label}</span>
          {acc && <span className="text-slate-500">({acc})</span>}
        </span>
      );
      return mapUrl ? (
        <a
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-700 dark:text-sky-300 hover:underline"
        >
          {content}
        </a>
      ) : (
        content
      );
    }

    case "image":
    case "file":
    case "barcode":
    case "audio":
    case "video":
    case "signature": {
      const alt =
        opts.imageAltField && row[opts.imageAltField]
          ? String(row[opts.imageAltField])
          : col.header;
      const mediaKind = skIsMediaFieldType(col.cellType) ? col.cellType : "file";
      return <SkMediaCell kind={mediaKind} value={raw} alt={alt} isAr={isAr} />;
    }

    case "text":
    default:
      return <span className="text-slate-900">{String(raw)}</span>;
  }
}
