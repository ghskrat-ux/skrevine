/** Optional local Tesseract.js OCR adapter loaded dynamically only when explicitly enabled. */
export interface SkOcrExtractedCandidate {
  field: string;
  value: string;
  confidence?: number;
}

export interface SkOcrResult {
  rawText: string;
  candidates: SkOcrExtractedCandidate[];
  engine: "ai-assist" | "tesseract" | "manual";
  warning?: string;
}

/**
 * Attempts to dynamically import `tesseract.js` without bundling it into the core build.
 * Note: tesseract.js (v7.0.0, Apache-2.0, ~1.4MB unpacked + WASM/traineddata downloads)
 * is NOT installed by default. Arabic plate accuracy is typically ~60-70%; human review is mandatory.
 */
export async function skRunOptionalTesseractOcr(
  image: File | Blob,
  options: { lang?: string; isAr?: boolean } = {}
): Promise<SkOcrResult> {
  const isAr = options.isAr ?? true;
  const lang = options.lang ?? "ara+eng";
  const pkgName = "tesseract.js";

  try {
    const mod = (await import(/* @vite-ignore */ pkgName)) as {
      createWorker?: (langs: string) => Promise<{
        recognize: (img: File | Blob) => Promise<{ data?: { text?: string; confidence?: number } }>;
        terminate: () => Promise<void>;
      }>;
    };

    if (typeof mod?.createWorker !== "function") {
      throw new Error("createWorker not found");
    }

    const worker = await mod.createWorker(lang);
    try {
      const out = await worker.recognize(image);
      const rawText = (out?.data?.text ?? "").trim();
      const confidence = out?.data?.confidence;
      return {
        rawText,
        candidates: rawText ? [{ field: "text", value: rawText, confidence }] : [],
        engine: "tesseract",
        warning: isAr
          ? "دقة التعرّف المحلي على العربية ولوحات المركبات محدودة (~60-70%). راجع النص وعدّله قبل الحفظ."
          : "Local Arabic/plate OCR accuracy is limited (~60-70%). Review and edit before saving.",
      };
    } finally {
      await worker.terminate();
    }
  } catch {
    return {
      rawText: "",
      candidates: [],
      engine: "manual",
      warning: isAr
        ? "مكتبة OCR المحلية (tesseract.js) غير مثبّتة. يُفضَّل مسح الباركود/QR أو استخدام مسار المراجعة عبر ai-assist."
        : "Local OCR library (tesseract.js) is not installed. Prefer barcode/QR scanning or ai-assist extraction.",
    };
  }
}
