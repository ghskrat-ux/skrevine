import { isNativePlatform } from "./isNative";

export interface PlatformShareFileOptions {
  filename: string;
  blob: Blob;
  mimeType: string;
  title?: string;
}

/**
 * مشاركة أو تنزيل ملف مُصدَّر (CSV / XLSX) بطريقة متوافقة مع الويب والموبايل:
 * - يستخدم Web Share API عند توفره على الجوال لدعم مشاركة الملفات.
 * - ويعود لتنزيل مباشر عبر Blob URL على المتصفح دون استخدام window.open.
 */
export async function platformShareFile({
  filename,
  blob,
  mimeType,
  title,
}: PlatformShareFileOptions): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  if (
    (isNativePlatform() || /Android|iPhone|iPad/i.test(navigator.userAgent)) &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    try {
      const file = new File([blob], filename, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: title ?? filename,
          files: [file],
        });
        return;
      }
    } catch {
      // المتابعة للتنزيل المباشر إذا ألغى المستخدم المشاركة أو لم يدعم المتصفح ملفات Share
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
