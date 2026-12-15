/** بيئات التشغيل المدعومة */
export type SkPlatformName = "web" | "android" | "ios";

interface CapacitorLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

/**
 * يتحقق مما إذا كان التطبيق يعمل داخل حاوية أصلية (Capacitor Android/iOS) أم متصفح الويب.
 */
export function isNativePlatform(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  if (cap && typeof cap.isNativePlatform === "function") {
    return Boolean(cap.isNativePlatform());
  }
  return false;
}

/**
 * يعيد اسم المنصة الحالية: `"web"` أو `"android"` أو `"ios"`.
 */
export function getPlatformName(): SkPlatformName {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  const name = cap?.getPlatform?.();
  if (name === "android" || name === "ios") return name;
  return "web";
}
