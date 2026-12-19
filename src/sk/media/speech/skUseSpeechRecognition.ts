/** Memoized hook wrapping Web Speech API (SpeechRecognition || webkitSpeechRecognition). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { skSanitizeScannedValue } from "../targets/resolveTarget";

export type SkSpeechErrorCode =
  | "not-supported"
  | "not-allowed"
  | "no-speech"
  | "network"
  | "audio-capture"
  | "aborted"
  | "unknown";

export interface SkSpeechError {
  code: SkSpeechErrorCode;
  message: string;
}

export interface SkUseSpeechRecognitionOptions {
  /** BCP-47 language tag. Defaults to "ar-IQ" (device support is unofficial; verify on target browsers). */
  lang?: string;
  interimResults?: boolean;
  continuous?: boolean;
  isAr?: boolean;
  onResult?: (transcript: string, isFinal: boolean) => void;
  onError?: (error: SkSpeechError | null) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as Record<string, unknown>;
  const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  return typeof ctor === "function" ? (ctor as SpeechRecognitionCtor) : null;
}

export function skMapSpeechError(rawCode: string, isAr = true): SkSpeechError {
  switch (rawCode) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        code: "not-allowed",
        message: isAr
          ? "تم رفض إذن الميكروفون. اسمح بالوصول من إعدادات المتصفح."
          : "Microphone permission was denied. Allow access in browser settings.",
      };
    case "no-speech":
      return {
        code: "no-speech",
        message: isAr
          ? "لم يتم التقاط أي كلام. حاول التحدث بوضوح قرب الميكروفون."
          : "No speech was detected. Try speaking clearly near the microphone.",
      };
    case "network":
      return {
        code: "network",
        message: isAr
          ? "تعذّر الاتصال بخدمة التعرّف الصوتي. تحقّق من الشبكة."
          : "Network error during speech recognition. Check your connection.",
      };
    case "audio-capture":
      return {
        code: "audio-capture",
        message: isAr
          ? "لم يُعثر على ميكروفون جاهز للتسجيل."
          : "No microphone was found for audio capture.",
      };
    case "aborted":
      return {
        code: "aborted",
        message: isAr ? "تم إيقاف الاستماع." : "Listening aborted.",
      };
    case "not-supported":
      return {
        code: "not-supported",
        message: isAr
          ? "الإدخال الصوتي غير مدعوم في هذا المتصفح."
          : "Speech recognition is not supported in this browser.",
      };
    default:
      return {
        code: "unknown",
        message: isAr ? "حدث خطأ غير متوقع أثناء الإملاء الصوتي." : "Unexpected speech recognition error.",
      };
  }
}

export const SK_SPEECH_LANG_OPTIONS = [
  { value: "ar-IQ", label: "العربية (العراق)", labelEn: "Arabic (Iraq)" },
  { value: "ar-SA", label: "العربية (السعودية)", labelEn: "Arabic (Saudi)" },
  { value: "en-US", label: "الإنجليزية", labelEn: "English (US)" },
] as const;

export function skUseSpeechRecognition({
  lang = "ar-IQ",
  interimResults = true,
  continuous = false,
  isAr = true,
  onResult,
  onError,
}: SkUseSpeechRecognitionOptions = {}) {
  const isSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [finalText, setFinalText] = useState("");
  const [error, setError] = useState<SkSpeechError | null>(null);

  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mountedRef = useRef(true);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore stop errors when already inactive.
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimText("");
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        recRef.current?.abort();
      } catch {
        // Ignore teardown errors.
      }
      recRef.current = null;
    };
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    onErrorRef.current?.(null);
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      const err = skMapSpeechError("not-supported", isAr);
      setError(err);
      onErrorRef.current?.(err);
      return;
    }

    try {
      recRef.current?.abort();
    } catch {
      // Ignore abort errors on previous instance.
    }

    setError(null);
    onErrorRef.current?.(null);
    setInterimText("");

    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = interimResults;
    rec.continuous = continuous;

    rec.onstart = () => {
      if (mountedRef.current) setIsListening(true);
    };

    rec.onend = () => {
      if (mountedRef.current) {
        setIsListening(false);
        setInterimText("");
      }
    };

    rec.onerror = (ev) => {
      if (!mountedRef.current) return;
      if (ev.error === "aborted") {
        setIsListening(false);
        setInterimText("");
        return;
      }
      const mapped = skMapSpeechError(ev.error, isAr);
      setError(mapped);
      setIsListening(false);
      setInterimText("");
      onErrorRef.current?.(mapped);
    };

    rec.onresult = (ev) => {
      if (!mountedRef.current) return;
      let interim = "";
      let finalChunk = "";
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        const raw = res?.[0]?.transcript ?? "";
        const clean = skSanitizeScannedValue(raw);
        if (!clean) continue;
        if (res.isFinal) {
          finalChunk = finalChunk ? `${finalChunk} ${clean}` : clean;
        } else {
          interim = interim ? `${interim} ${clean}` : clean;
        }
      }
      setInterimText(interim);
      if (interim) {
        onResultRef.current?.(interim, false);
      }
      if (finalChunk) {
        setFinalText(finalChunk);
        onResultRef.current?.(finalChunk, true);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      const err = skMapSpeechError("unknown", isAr);
      setError(err);
      setIsListening(false);
      onErrorRef.current?.(err);
    }
  }, [continuous, interimResults, isAr, lang]);

  const toggle = useCallback(() => {
    if (isListening) stop();
    else start();
  }, [isListening, start, stop]);

  const state = useMemo(
    () => ({ isSupported, isListening, interimText, finalText, error }),
    [error, finalText, interimText, isListening, isSupported]
  );

  const actions = useMemo(
    () => ({ start, stop, toggle, clearError }),
    [clearError, start, stop, toggle]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}
