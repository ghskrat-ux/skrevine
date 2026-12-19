/** Reusable speech-to-text button attaching to any field, search box, or callback using targets/ pattern. */
import React, { useCallback, useMemo, useRef } from "react";
import { useTranslate } from "@refinedev/core";
import { Mic, MicOff } from "lucide-react";
import { skResolveScanTarget } from "../targets/resolveTarget";
import type { SkScanMode, SkScanResolveResult, SkScanTargetConfig } from "../targets/types";
import { skUseSpeechRecognition } from "./skUseSpeechRecognition";

export interface SkSpeechButtonProps<TData = Record<string, unknown>> {
  target?: Pick<
    SkScanTargetConfig<TData>,
    "type" | "targetKey" | "targetRef" | "mode" | "appendSeparator" | "getCurrentValue" | "onSetValue" | "onCallback"
  >;
  targetRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  targetKey?: string;
  mode?: SkScanMode;
  lang?: string;
  interimResults?: boolean;
  continuous?: boolean;
  hideWhenUnsupported?: boolean;
  onTranscript?: (text: string, isFinal: boolean, result?: SkScanResolveResult<TData>) => void;
  disabled?: boolean;
  isAr?: boolean;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function SkSpeechButton<TData = Record<string, unknown>>({
  target,
  targetRef,
  targetKey,
  mode = "append",
  lang = "ar-IQ",
  interimResults = true,
  continuous = false,
  hideWhenUnsupported = false,
  onTranscript,
  disabled = false,
  isAr = true,
  label,
  compact = true,
  className = "",
}: SkSpeechButtonProps<TData>) {
  const t = useTranslate();
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const resolvedTarget = useMemo<SkScanTargetConfig<TData>>(() => {
    if (target) {
      return {
        ...target,
        type: target.type,
        targetRef: target.targetRef ?? targetRef,
        targetKey: target.targetKey ?? targetKey,
        mode: target.mode ?? mode,
      };
    }
    return {
      type: targetRef || targetKey ? "field" : "callback",
      targetRef,
      targetKey,
      mode,
    };
  }, [mode, target, targetKey, targetRef]);

  const targetObjRef = useRef(resolvedTarget);
  targetObjRef.current = resolvedTarget;

  const handleResult = useCallback(
    (transcript: string, isFinal: boolean) => {
      if (!isFinal) {
        onTranscriptRef.current?.(transcript, false);
        return;
      }
      const res = skResolveScanTarget(transcript, targetObjRef.current, { isAr });
      onTranscriptRef.current?.(res.sanitizedCode, true, res);
    },
    [isAr]
  );

  const speech = skUseSpeechRecognition({
    lang,
    interimResults,
    continuous,
    isAr,
    onResult: handleResult,
  });

  if (!speech.state.isSupported && hideWhenUnsupported) {
    return null;
  }

  const baseLabel =
    label ??
    (speech.state.isListening
      ? t("sk.speech.stop", undefined, isAr ? "إيقاف الإملاء الصوتي" : "Stop dictation")
      : t("sk.speech.start", undefined, isAr ? "إدخال صوتي" : "Voice input"));

  const tooltip = !speech.state.isSupported
    ? t(
        "sk.speech.notSupported",
        undefined,
        isAr ? "الإدخال الصوتي غير مدعوم في هذا المتصفح — يمكنك الكتابة يدوياً" : "Speech input is not supported in this browser — type manually"
      )
    : baseLabel;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={disabled || !speech.state.isSupported}
        onClick={speech.actions.toggle}
        aria-label={tooltip}
        aria-pressed={speech.state.isListening}
        title={tooltip}
        className={`sk-touch-target sk-focus-ring inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2.5 py-2 rounded-lg border sk-text-xs font-medium disabled:opacity-50 transition-colors ${
          speech.state.isListening
            ? "border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200"
            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
        } ${className}`}
      >
        {speech.state.isListening ? (
          <MicOff className="w-4 h-4 shrink-0 animate-pulse" aria-hidden="true" />
        ) : (
          <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        {!compact && <span>{baseLabel}</span>}
      </button>

      {speech.state.isListening && (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 sk-text-xs"
        >
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" aria-hidden="true" />
          <span className="max-w-[180px] truncate">
            {speech.state.interimText || (isAr ? "جارٍ الاستماع..." : "Listening...")}
          </span>
        </span>
      )}

      {speech.state.error && (
        <span role="alert" className="sk-text-xs text-rose-700 dark:text-rose-300">
          {speech.state.error.message}
        </span>
      )}
    </span>
  );
}
