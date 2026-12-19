/** Contact action buttons (tel:, sms:, mailto:, WhatsApp wa.me) with digit normalization and raw display. */
import React, { useMemo } from "react";
import { useTranslate } from "@refinedev/core";
import { Mail, MessageCircle, MessageSquare, Phone } from "lucide-react";
import {
  SK_DEFAULT_COUNTRY_CODE,
  skBuildMailtoHref,
  skBuildSmsHref,
  skBuildTelHref,
  skBuildWhatsappHref,
} from "./phoneUtils";
import type { SkContactActionKind, SkMediaActionBaseProps } from "./types";

export interface SkContactActionsProps extends SkMediaActionBaseProps {
  phone?: string | null;
  email?: string | null;
  message?: string;
  subject?: string;
  /** Default country code used when normalizing local numbers. Defaults to Iraq (+964). */
  defaultCountryCode?: string;
  /** Which contact actions to render. Defaults to available valid ones. */
  kinds?: SkContactActionKind[];
  /** Show the raw original phone/email string as plain text beside actions. */
  showRawValue?: boolean;
}

export const SkContactActions: React.FC<SkContactActionsProps> = ({
  phone,
  email,
  message,
  subject,
  defaultCountryCode = SK_DEFAULT_COUNTRY_CODE,
  kinds,
  showRawValue = false,
  disabled = false,
  isAr = true,
  compact = true,
  className = "",
  onResult,
}) => {
  const t = useTranslate();

  const links = useMemo(() => {
    const requested = new Set<SkContactActionKind>(
      kinds ?? ["call", "sms", "whatsapp", "email"]
    );
    const items: Array<{
      kind: SkContactActionKind;
      href: string;
      label: string;
      external?: boolean;
      icon: React.ReactNode;
      tone: string;
    }> = [];

    if (requested.has("call")) {
      const href = skBuildTelHref(phone, defaultCountryCode);
      if (href) {
        items.push({
          kind: "call",
          href,
          label: t("sk.actions.call", undefined, isAr ? "اتصال" : "Call"),
          icon: <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />,
          tone: "border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50",
        });
      }
    }

    if (requested.has("sms")) {
      const href = skBuildSmsHref(phone, message, defaultCountryCode);
      if (href) {
        items.push({
          kind: "sms",
          href,
          label: t("sk.actions.sms", undefined, isAr ? "رسالة نصية" : "SMS"),
          icon: <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />,
          tone: "border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/50",
        });
      }
    }

    if (requested.has("whatsapp")) {
      const href = skBuildWhatsappHref(phone, message, defaultCountryCode);
      if (href) {
        items.push({
          kind: "whatsapp",
          href,
          label: t("sk.actions.whatsapp", undefined, isAr ? "واتساب" : "WhatsApp"),
          external: true,
          icon: <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />,
          tone: "border-green-200 dark:border-green-800 bg-green-50/70 dark:bg-green-950/40 text-green-800 dark:text-green-200 hover:bg-green-100 dark:hover:bg-green-900/50",
        });
      }
    }

    if (requested.has("email")) {
      const href = skBuildMailtoHref(email, subject, message);
      if (href) {
        items.push({
          kind: "email",
          href,
          label: t("sk.actions.email", undefined, isAr ? "بريد إلكتروني" : "Email"),
          icon: <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />,
          tone: "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800",
        });
      }
    }

    return items;
  }, [defaultCountryCode, email, isAr, kinds, message, phone, subject, t]);

  const rawText = useMemo(() => {
    const parts: string[] = [];
    if (typeof phone === "string" && phone.trim()) parts.push(phone.trim());
    if (typeof email === "string" && email.trim()) parts.push(email.trim());
    return parts.join(" · ");
  }, [email, phone]);

  if (links.length === 0 && !showRawValue) return null;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      {showRawValue && rawText && (
        <span dir="ltr" className="sk-text-xs text-slate-700 dark:text-slate-200 select-all">
          {rawText}
        </span>
      )}

      {links.map((item) => {
        if (disabled) {
          return (
            <span
              key={item.kind}
              aria-disabled="true"
              className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 sk-text-xs opacity-50"
            >
              {item.icon}
              {!compact && <span>{item.label}</span>}
            </span>
          );
        }

        return (
          <a
            key={item.kind}
            href={item.href}
            {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            aria-label={`${item.label}${rawText ? `: ${rawText}` : ""}`}
            title={item.label}
            onClick={() => onResult?.({ ok: true, action: item.kind, method: "href" })}
            className={`sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2.5 py-2 rounded-lg border sk-text-xs font-medium transition-colors ${item.tone}`}
          >
            {item.icon}
            {!compact && <span>{item.label}</span>}
          </a>
        );
      })}
    </span>
  );
};
