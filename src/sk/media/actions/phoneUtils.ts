/** Pure phone/email sanitization and contact URI builders (Arabic/Indic digits -> Latin, default +964). */
const ARABIC_INDIC_MAP: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

export const SK_DEFAULT_COUNTRY_CODE = "+964";

/** Converts Arabic-Indic and Eastern Arabic-Indic numerals to ASCII Latin digits. */
export function skNormalizePhoneDigits(input: string): string {
  if (typeof input !== "string") return "";
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Normalizes a raw phone string into an E.164-like digits string (leading `+` + country code).
 * Returns null if the resulting phone number is invalid (fewer than 7 or more than 15 digits).
 */
export function skNormalizePhoneNumber(
  raw: string | null | undefined,
  defaultCountryCode: string = SK_DEFAULT_COUNTRY_CODE
): { display: string; e164: string; waDigits: string } | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const latin = skNormalizePhoneDigits(trimmed);
  const hasPlus = latin.startsWith("+");
  const digitsOnly = latin.replace(/[^\d]/g, "");
  if (!digitsOnly) return null;

  const ccDigits = skNormalizePhoneDigits(defaultCountryCode).replace(/[^\d]/g, "") || "964";

  let normalizedDigits: string;
  if (hasPlus) {
    normalizedDigits = digitsOnly;
  } else if (digitsOnly.startsWith("00")) {
    normalizedDigits = digitsOnly.slice(2);
  } else if (digitsOnly.startsWith(ccDigits) && digitsOnly.length >= ccDigits.length + 7) {
    normalizedDigits = digitsOnly;
  } else if (digitsOnly.startsWith("0")) {
    normalizedDigits = `${ccDigits}${digitsOnly.slice(1)}`;
  } else if (digitsOnly.length <= 10) {
    normalizedDigits = `${ccDigits}${digitsOnly}`;
  } else {
    normalizedDigits = digitsOnly;
  }

  if (normalizedDigits.length < 7 || normalizedDigits.length > 15) {
    return null;
  }

  return {
    display: trimmed,
    e164: `+${normalizedDigits}`,
    waDigits: normalizedDigits,
  };
}

export function skIsValidEmail(raw: string | null | undefined): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(trimmed);
}

export function skBuildTelHref(
  rawPhone: string | null | undefined,
  defaultCountryCode: string = SK_DEFAULT_COUNTRY_CODE
): string | null {
  const parsed = skNormalizePhoneNumber(rawPhone, defaultCountryCode);
  return parsed ? `tel:${parsed.e164}` : null;
}

export function skBuildSmsHref(
  rawPhone: string | null | undefined,
  body?: string,
  defaultCountryCode: string = SK_DEFAULT_COUNTRY_CODE
): string | null {
  const parsed = skNormalizePhoneNumber(rawPhone, defaultCountryCode);
  if (!parsed) return null;
  const safeBody = typeof body === "string" ? body.trim() : "";
  return safeBody
    ? `sms:${parsed.e164}?body=${encodeURIComponent(safeBody)}`
    : `sms:${parsed.e164}`;
}

export function skBuildMailtoHref(
  rawEmail: string | null | undefined,
  subject?: string,
  body?: string
): string | null {
  if (!skIsValidEmail(rawEmail)) return null;
  const email = (rawEmail as string).trim();
  const params: string[] = [];
  if (subject?.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body?.trim()) params.push(`body=${encodeURIComponent(body.trim())}`);
  return params.length > 0 ? `mailto:${email}?${params.join("&")}` : `mailto:${email}`;
}

export function skBuildWhatsappHref(
  rawPhone: string | null | undefined,
  text?: string,
  defaultCountryCode: string = SK_DEFAULT_COUNTRY_CODE
): string | null {
  const parsed = skNormalizePhoneNumber(rawPhone, defaultCountryCode);
  if (!parsed) return null;
  const safeText = typeof text === "string" ? text.trim() : "";
  return safeText
    ? `https://wa.me/${parsed.waDigits}?text=${encodeURIComponent(safeText)}`
    : `https://wa.me/${parsed.waDigits}`;
}
