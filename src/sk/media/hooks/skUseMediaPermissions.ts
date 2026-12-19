/** Hook mapping camera/microphone permission errors to clear user-facing messages. */
import { useCallback, useMemo, useState } from "react";
import { skDetectMediaCapabilities } from "../capabilities";
import type { SkMediaCapabilities, SkMediaError, SkMediaErrorCode } from "../types";

export function skNormalizeMediaError(err: unknown, isAr = true): SkMediaError {
  if (err && typeof err === "object" && "code" in err && "message" in err && "recoverable" in err) {
    return err as SkMediaError;
  }
  const domErr = err as { name?: string; message?: string } | undefined;
  const name = domErr?.name ?? "";

  let code: SkMediaErrorCode = "UNKNOWN";
  let message = isAr ? "تعذر الوصول إلى الجهاز المطلوب." : "Unable to access the requested device.";

  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    code = "PERMISSION_DENIED";
    message = isAr
      ? "تم رفض الإذن. يمكنك السماح به من إعدادات المتصفح أو استخدام خيار رفع ملف / إدخال يدوي."
      : "Permission denied. Allow access in browser settings or use file upload / manual entry.";
  } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    code = "DEVICE_NOT_FOUND";
    message = isAr
      ? "لم يتم العثور على كاميرا أو ميكروفون متصل بهذا الجهاز."
      : "No camera or microphone was found on this device.";
  } else if (name === "NotReadableError" || name === "TrackStartError") {
    code = "DEVICE_IN_USE";
    message = isAr
      ? "الجهاز قيد الاستخدام من تطبيق آخر. أغلقه وحاول مجدداً."
      : "The device is currently used by another app. Close it and try again.";
  } else if (name === "SecurityError") {
    code = "INSECURE_CONTEXT";
    message = isAr
      ? "تتطلب الكاميرا والميكروفون اتصالاً آمناً (HTTPS)."
      : "Camera and microphone require a secure HTTPS connection.";
  } else if (name === "NotSupportedError") {
    code = "NOT_SUPPORTED";
    message = isAr
      ? "المتصفح الحالي لا يدعم هذه الميزة. استخدم بديل رفع الملف."
      : "This feature is not supported in your browser. Please upload a file instead.";
  } else if (domErr?.message) {
    message = domErr.message;
  }

  return { code, message, recoverable: true, cause: err };
}

export interface SkUseMediaPermissionsReturn {
  state: {
    capabilities: SkMediaCapabilities;
    error: SkMediaError | null;
    isRequesting: boolean;
  };
  actions: {
    clearError: () => void;
    reportError: (err: unknown) => SkMediaError;
    checkSecureContext: () => boolean;
    refreshCapabilities: () => SkMediaCapabilities;
  };
}

export function skUseMediaPermissions(isAr = true): SkUseMediaPermissionsReturn {
  const [capabilities, setCapabilities] = useState<SkMediaCapabilities>(() =>
    skDetectMediaCapabilities()
  );
  const [error, setError] = useState<SkMediaError | null>(null);
  const [isRequesting] = useState(false);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const reportError = useCallback(
    (err: unknown): SkMediaError => {
      const normalized = skNormalizeMediaError(err, isAr);
      setError(normalized);
      return normalized;
    },
    [isAr]
  );

  const checkSecureContext = useCallback((): boolean => {
    const caps = skDetectMediaCapabilities();
    setCapabilities(caps);
    if (!caps.isSecureContext && !caps.isNativePlatform) {
      setError({
        code: "INSECURE_CONTEXT",
        message: isAr
          ? "تتطلب هذه الميزة اتصالاً آمناً (HTTPS). يمكنك اختيار ملف من جهازك كبديل."
          : "This feature requires HTTPS. You can choose a file from your device instead.",
        recoverable: true,
      });
      return false;
    }
    return true;
  }, [isAr]);

  const refreshCapabilities = useCallback((): SkMediaCapabilities => {
    const next = skDetectMediaCapabilities();
    setCapabilities(next);
    return next;
  }, []);

  const state = useMemo(
    () => ({ capabilities, error, isRequesting }),
    [capabilities, error, isRequesting]
  );

  const actions = useMemo(
    () => ({ clearError, reportError, checkSecureContext, refreshCapabilities }),
    [checkSecureContext, clearError, refreshCapabilities, reportError]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}
