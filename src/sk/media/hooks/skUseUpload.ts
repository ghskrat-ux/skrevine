/** Upload hook supporting configurable storage providers (server, signedUrl, inline), progress, cancellation, and retry. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  SkMediaError,
  SkMediaStorageConfig,
  SkMediaUploadHandler,
  SkMediaValue,
} from "../types";

import { skResolveEffectiveMaxSizeMB } from "../utils/validateFile";

export interface SkUseUploadOptions {
  uploadUrl?: string;
  storage?: SkMediaStorageConfig;
  maxSizeMB?: number;
  getHeaders?: () => Record<string, string>;
  onUpload?: SkMediaUploadHandler;
  isAr?: boolean;
}

export interface SkUploadMeta {
  name: string;
  mime: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
}

interface PresignResponseData {
  uploadUrl: string;
  method?: "PUT" | "POST";
  headers?: Record<string, string>;
  fields?: Record<string, string>;
  media?: Partial<SkMediaValue>;
}

function buildMetadataRef(
  data: Partial<SkMediaValue> | undefined,
  meta: SkUploadMeta,
  fallbackUrl = ""
): SkMediaValue {
  return {
    url: data?.url ?? fallbackUrl,
    name: data?.name ?? meta.name,
    mime: data?.mime ?? meta.mime,
    size: data?.size ?? meta.size,
    ...(data?.width !== undefined
      ? { width: data.width }
      : meta.width !== undefined
      ? { width: meta.width }
      : {}),
    ...(data?.height !== undefined
      ? { height: data.height }
      : meta.height !== undefined
      ? { height: meta.height }
      : {}),
    ...(data?.duration !== undefined
      ? { duration: data.duration }
      : meta.duration !== undefined
      ? { duration: meta.duration }
      : {}),
  };
}

export function skUseUpload({
  uploadUrl,
  storage,
  maxSizeMB,
  getHeaders,
  onUpload,
  isAr = true,
}: SkUseUploadOptions = {}) {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<SkMediaError | null>(null);

  const onUploadRef = useRef(onUpload);
  onUploadRef.current = onUpload;
  const getHeadersRef = useRef(getHeaders);
  getHeadersRef.current = getHeaders;
  const abortRef = useRef<AbortController | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const lastJobRef = useRef<{ blob: Blob; meta: SkUploadMeta } | null>(null);
  const localUrlsRef = useRef<string[]>([]);

  const provider = storage?.provider ?? (uploadUrl || storage?.uploadUrl ? "server" : "inline");
  const effectiveUploadUrl = storage?.uploadUrl ?? uploadUrl;
  const pathTemplate = storage?.pathTemplate;
  const access = storage?.access;
  const effectiveMaxSizeMB = skResolveEffectiveMaxSizeMB(
    maxSizeMB,
    storage?.maxSizeMB,
    0
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      xhrRef.current?.abort();
      for (const url of localUrlsRef.current) {
        if (typeof URL !== "undefined" && URL.revokeObjectURL) {
          URL.revokeObjectURL(url);
        }
      }
      localUrlsRef.current = [];
    };
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    xhrRef.current?.abort();
    abortRef.current = null;
    xhrRef.current = null;
    setIsUploading(false);
    setProgress(0);
    setError({
      code: "UPLOAD_CANCELLED",
      message: isAr ? "تم إلغاء الرفع." : "Upload cancelled.",
      recoverable: true,
    });
  }, [isAr]);

  const sendXhr = useCallback(
    (
      method: "POST" | "PUT",
      url: string,
      body: FormData | Blob,
      extraHeaders: Record<string, string>
    ): Promise<string> =>
      new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        xhr.open(method, url, true);
        for (const [k, v] of Object.entries(extraHeaders)) {
          xhr.setRequestHeader(k, v);
        }
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(xhr.responseText || "");
          } else {
            reject(new Error(`HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () =>
          reject(new Error(isAr ? "فشل الاتصال بالخادم." : "Network upload error."));
        xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
        xhr.send(body);
      }),
    [isAr]
  );

  const upload = useCallback(
    async (blob: Blob, meta: SkUploadMeta): Promise<SkMediaValue | null> => {
      lastJobRef.current = { blob, meta };
      setError(null);

      if (effectiveMaxSizeMB > 0 && blob.size > effectiveMaxSizeMB * 1024 * 1024) {
        setError({
          code: "FILE_TOO_LARGE",
          message: isAr
            ? `حجم الملف يتجاوز الحد المسموح (${effectiveMaxSizeMB} ميجابايت).`
            : `File size exceeds the maximum limit (${effectiveMaxSizeMB} MB).`,
          recoverable: true,
        });
        return null;
      }

      setIsUploading(true);
      setProgress(0);

      try {
        if (onUploadRef.current) {
          const controller = new AbortController();
          abortRef.current = controller;
          const result = await onUploadRef.current(blob, meta, {
            signal: controller.signal,
            onProgress: (pct) => setProgress(Math.max(0, Math.min(100, Math.round(pct)))),
          });
          setProgress(100);
          return result;
        }

        if (provider === "signedUrl") {
          const presignUrl = effectiveUploadUrl ?? "/api/uploads/presign";
          const controller = new AbortController();
          abortRef.current = controller;
          const res = await fetch(presignUrl, {
            method: "POST",
            signal: controller.signal,
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
              ...(getHeadersRef.current?.() ?? {}),
            },
            body: JSON.stringify({
              name: meta.name,
              mime: meta.mime,
              size: meta.size,
              ...(pathTemplate ? { pathTemplate } : {}),
              ...(access ? { access } : {}),
            }),
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const json = await res.json();
          const presign = (json?.ok ? json.data : json) as PresignResponseData;
          if (!presign?.uploadUrl) {
            throw new Error(isAr ? "استجابة توقيع الرفع غير صالحة." : "Invalid presign response.");
          }

          if (presign.method === "POST") {
            const form = new FormData();
            for (const [k, v] of Object.entries(presign.fields ?? {})) {
              form.append(k, v);
            }
            form.append("file", blob, meta.name);
            await sendXhr("POST", presign.uploadUrl, form, presign.headers ?? {});
          } else {
            await sendXhr("PUT", presign.uploadUrl, blob, {
              "Content-Type": meta.mime,
              ...(presign.headers ?? {}),
            });
          }

          setProgress(100);
          return buildMetadataRef(presign.media, meta);
        }

        if (provider === "server" && effectiveUploadUrl && typeof XMLHttpRequest !== "undefined") {
          const form = new FormData();
          form.append("file", blob, meta.name);
          form.append("name", meta.name);
          form.append("mime", meta.mime);
          if (meta.width !== undefined) form.append("width", String(meta.width));
          if (meta.height !== undefined) form.append("height", String(meta.height));
          if (meta.duration !== undefined) form.append("duration", String(meta.duration));
          // Server remains authoritative for final path calculation, validation, and permissions.
          if (pathTemplate) form.append("pathTemplate", pathTemplate);
          if (access) form.append("access", access);

          const text = await sendXhr(
            "POST",
            effectiveUploadUrl,
            form,
            getHeadersRef.current?.() ?? {}
          );
          const json = JSON.parse(text);
          const data = (json?.ok ? json.data : json) as Partial<SkMediaValue>;
          setProgress(100);
          return buildMetadataRef(data, meta);
        }

        const localUrl =
          typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
            ? URL.createObjectURL(blob)
            : "";
        if (localUrl) localUrlsRef.current.push(localUrl);
        setProgress(100);
        return buildMetadataRef(undefined, meta, localUrl);
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === "AbortError";
        setError({
          code: isAbort ? "UPLOAD_CANCELLED" : "UPLOAD_FAILED",
          message: isAbort
            ? isAr
              ? "تم إلغاء الرفع."
              : "Upload cancelled."
            : err instanceof Error
            ? err.message
            : isAr
            ? "فشل رفع الملف."
            : "Upload failed.",
          recoverable: true,
          cause: err,
        });
        return null;
      } finally {
        abortRef.current = null;
        xhrRef.current = null;
        setIsUploading(false);
      }
    },
    [access, effectiveMaxSizeMB, effectiveUploadUrl, isAr, pathTemplate, provider, sendXhr]
  );

  const retry = useCallback(async (): Promise<SkMediaValue | null> => {
    const last = lastJobRef.current;
    if (!last) return null;
    return upload(last.blob, last.meta);
  }, [upload]);

  const clearError = useCallback(() => setError(null), []);

  const state = useMemo(
    () => ({
      isUploading,
      progress,
      error,
      provider,
      canRetry: Boolean(lastJobRef.current && error),
    }),
    [error, isUploading, progress, provider]
  );

  const actions = useMemo(
    () => ({ upload, cancel, retry, clearError }),
    [cancel, clearError, retry, upload]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}
