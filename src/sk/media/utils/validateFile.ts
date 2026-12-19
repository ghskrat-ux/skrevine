/** Client-side file type, extension, and size validation helper. */
import type { SkMediaError } from "../types";

export interface SkValidateFileOptions {
  accept?: string | string[];
  allowedExtensions?: string[];
  maxSizeMB?: number;
  isAr?: boolean;
}

export interface SkValidateFileResult {
  valid: boolean;
  error: SkMediaError | null;
}

/**
 * Resolves the effective max file size in MB across field `options.maxSizeMB`
 * and `storage.maxSizeMB`. When both are positive finite numbers, the stricter
 * (smaller) limit wins.
 */
export function skResolveEffectiveMaxSizeMB(
  optionsMaxSizeMB: number | undefined,
  storageMaxSizeMB: number | undefined,
  fallbackMB: number
): number {
  const candidates = [optionsMaxSizeMB, storageMaxSizeMB].filter(
    (n): n is number => typeof n === "number" && Number.isFinite(n) && n > 0
  );
  if (candidates.length === 0) return fallbackMB;
  return Math.min(...candidates);
}

function normalizeAcceptTokens(accept?: string | string[]): string[] {
  if (!accept) return [];
  const raw = Array.isArray(accept) ? accept : accept.split(",");
  return raw.map((t) => t.trim().toLowerCase()).filter(Boolean);
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx < 0 || idx === name.length - 1) return "";
  return name.slice(idx).toLowerCase();
}

export function skMatchesAcceptToken(file: { name: string; type: string }, token: string): boolean {
  const mime = (file.type || "").toLowerCase();
  const ext = getFileExtension(file.name || "");
  if (token.startsWith(".")) {
    return ext === token;
  }
  if (token.endsWith("/*")) {
    const prefix = token.slice(0, -1);
    return mime.startsWith(prefix);
  }
  return mime === token;
}

export function skValidateFile(
  file: { name: string; type: string; size: number },
  options: SkValidateFileOptions = {}
): SkValidateFileResult {
  const isAr = options.isAr ?? true;
  const tokens = normalizeAcceptTokens(options.accept);
  const ext = getFileExtension(file.name || "");

  if (options.allowedExtensions && options.allowedExtensions.length > 0) {
    const normalizedAllowed = options.allowedExtensions.map((e) =>
      e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`
    );
    if (!ext || !normalizedAllowed.includes(ext)) {
      return {
        valid: false,
        error: {
          code: "INVALID_EXTENSION",
          message: isAr
            ? `امتداد الملف غير مسموح به (${ext || "بلا امتداد"}).`
            : `File extension is not allowed (${ext || "none"}).`,
          recoverable: true,
        },
      };
    }
  }

  if (tokens.length > 0) {
    const matched = tokens.some((token) => skMatchesAcceptToken(file, token));
    if (!matched) {
      return {
        valid: false,
        error: {
          code: "INVALID_TYPE",
          message: isAr
            ? `نوع الملف غير مدعوم (${file.type || ext || "غير معروف"}).`
            : `Unsupported file type (${file.type || ext || "unknown"}).`,
          recoverable: true,
        },
      };
    }
  }

  const maxSizeMB = options.maxSizeMB ?? 10;
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: {
        code: "FILE_TOO_LARGE",
        message: isAr
          ? `حجم الملف يتجاوز الحد المسموح (${maxSizeMB} ميجابايت).`
          : `File size exceeds the maximum limit (${maxSizeMB} MB).`,
        recoverable: true,
      },
    };
  }

  return { valid: true, error: null };
}

export function skBuildAcceptMap(accept?: string | string[]): Record<string, string[]> | undefined {
  const tokens = normalizeAcceptTokens(accept);
  if (tokens.length === 0) return undefined;
  const map: Record<string, string[]> = {};
  for (const token of tokens) {
    if (token.startsWith(".")) {
      const bucket = "application/octet-stream";
      if (!map[bucket]) map[bucket] = [];
      map[bucket].push(token);
    } else if (!map[token]) {
      map[token] = [];
    }
  }
  return map;
}
