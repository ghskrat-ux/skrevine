function resolveApiUrl(): string {
  const raw = (import.meta.env.VITE_API_URL ?? "").trim();
  if (/^(https?:\/\/|\/)/i.test(raw)) {
    return raw.replace(/\/+$/, "") || "/api";
  }
  return "/api";
}

/**
 * عنوان الخادم الرئيسي المقرؤ من متغير البيئة `VITE_API_URL`.
 * يتأكد من أن القيمة رابط صالح (`http://` أو `https://` أو `/...`)،
 * ويعود بأمان إلى `"/api"` في التطوير أو إذا لم تكن القيمة صالحة.
 */
export const API_URL = resolveApiUrl();
