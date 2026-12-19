/** Shared audio/video MediaRecorder hook with MIME negotiation, pause/resume, timer, and safe teardown. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { skGetMediaAdapter, skStopStreamTracks, type SkMediaStreamSession } from "../adapters";
import type { SkMediaError, SkMediaFacingMode } from "../types";
import { skExtensionFromMime } from "../utils/pickMimeType";
import { skNormalizeMediaError } from "./skUseMediaPermissions";

export type SkRecorderStatus = "idle" | "recording" | "paused" | "recorded" | "error";

export interface SkUseMediaRecorderOptions {
  kind: "audio" | "video";
  maxDurationSec?: number;
  videoBitsPerSecond?: number;
  facing?: SkMediaFacingMode;
  isAr?: boolean;
}

export interface SkUseMediaRecorderReturn {
  state: {
    status: SkRecorderStatus;
    elapsedSec: number;
    maxDurationSec: number;
    blob: Blob | null;
    file: File | null;
    previewUrl: string | null;
    mimeType: string;
    liveStream: MediaStream | null;
    error: SkMediaError | null;
  };
  actions: {
    start: () => Promise<void>;
    pause: () => void;
    resume: () => void;
    stop: () => void;
    reset: () => void;
  };
}

export function skUseMediaRecorder({
  kind,
  maxDurationSec,
  videoBitsPerSecond = 2_500_000,
  facing = "environment",
  isAr = true,
}: SkUseMediaRecorderOptions): SkUseMediaRecorderReturn {
  const defaultMax = kind === "video" ? 300 : 600;
  const effectiveMax = maxDurationSec ?? defaultMax;

  const [status, setStatus] = useState<SkRecorderStatus>("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>(kind === "video" ? "video/mp4" : "audio/mp4");
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<SkMediaError | null>(null);

  const sessionRef = useRef<SkMediaStreamSession | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);
  const mountedRef = useRef(true);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current && typeof URL !== "undefined" && URL.revokeObjectURL) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const releaseTracks = useCallback(() => {
    clearTimer();
    if (sessionRef.current) {
      sessionRef.current.stop();
      sessionRef.current = null;
    } else if (recorderRef.current?.stream) {
      skStopStreamTracks(recorderRef.current.stream);
    }
    recorderRef.current = null;
    if (mountedRef.current) setLiveStream(null);
  }, [clearTimer]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // Ignore teardown stop error.
      }
      releaseTracks();
      revokePreview();
    };
  }, [releaseTracks, revokePreview]);

  const stop = useCallback(() => {
    clearTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        releaseTracks();
      }
    } else {
      releaseTracks();
    }
  }, [clearTimer, releaseTracks]);

  const startTimer = useCallback(() => {
    clearTimer();
    timerRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
      const next = elapsedRef.current;
      if (mountedRef.current) setElapsedSec(next);
      if (next >= effectiveMax) {
        stop();
      }
    }, 1000);
  }, [clearTimer, effectiveMax, stop]);

  const start = useCallback(async () => {
    setError(null);
    revokePreview();
    setPreviewUrl(null);
    setBlob(null);
    setFile(null);
    chunksRef.current = [];
    elapsedRef.current = 0;
    setElapsedSec(0);

    if (typeof MediaRecorder === "undefined") {
      setError({
        code: "NOT_SUPPORTED",
        message: isAr
          ? "تسجيل الوسائط غير مدعوم في هذا المتصفح. يمكنك اختيار ملف جاهز."
          : "Media recording is not supported in this browser. Please select a file instead.",
        recoverable: true,
      });
      setStatus("error");
      return;
    }

    try {
      releaseTracks();
      const adapter = await skGetMediaAdapter();
      const session =
        kind === "video"
          ? await adapter.openVideoStream({ facing, maxDurationSec: effectiveMax, videoBitsPerSecond })
          : await adapter.openAudioStream({ maxDurationSec: effectiveMax });

      if (!mountedRef.current) {
        session.stop();
        return;
      }

      sessionRef.current = session;
      setLiveStream(session.stream);
      setMimeType(session.mimeType);

      const recOptions: MediaRecorderOptions = {};
      if (session.mimeType) recOptions.mimeType = session.mimeType;
      if (kind === "video" && videoBitsPerSecond) recOptions.videoBitsPerSecond = videoBitsPerSecond;

      const recorder = new MediaRecorder(session.stream, recOptions);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || session.mimeType || (kind === "video" ? "video/mp4" : "audio/mp4");
        const nextBlob = new Blob(chunksRef.current, { type: finalMime });
        const ext = skExtensionFromMime(finalMime);
        const nextFile = new File([nextBlob], `${kind}-${Date.now()}.${ext}`, { type: finalMime });
        const url =
          typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
            ? URL.createObjectURL(nextBlob)
            : null;
        previewUrlRef.current = url;
        releaseTracks();
        if (!mountedRef.current) return;
        setMimeType(finalMime);
        setBlob(nextBlob);
        setFile(nextFile);
        setPreviewUrl(url);
        setStatus("recorded");
      };

      recorder.start(250);
      setStatus("recording");
      startTimer();
    } catch (err) {
      releaseTracks();
      const normalized = skNormalizeMediaError(err, isAr);
      if (mountedRef.current) {
        setError(normalized);
        setStatus("error");
      }
    }
  }, [effectiveMax, facing, isAr, kind, releaseTracks, revokePreview, startTimer, videoBitsPerSecond]);

  const pause = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === "recording" && typeof rec.pause === "function") {
      rec.pause();
      clearTimer();
      setStatus("paused");
    }
  }, [clearTimer]);

  const resume = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === "paused" && typeof rec.resume === "function") {
      rec.resume();
      setStatus("recording");
      startTimer();
    }
  }, [startTimer]);

  const reset = useCallback(() => {
    releaseTracks();
    revokePreview();
    chunksRef.current = [];
    elapsedRef.current = 0;
    setElapsedSec(0);
    setBlob(null);
    setFile(null);
    setPreviewUrl(null);
    setError(null);
    setStatus("idle");
  }, [releaseTracks, revokePreview]);

  const state = useMemo(
    () => ({
      status,
      elapsedSec,
      maxDurationSec: effectiveMax,
      blob,
      file,
      previewUrl,
      mimeType,
      liveStream,
      error,
    }),
    [blob, effectiveMax, elapsedSec, error, file, liveStream, mimeType, previewUrl, status]
  );

  const actions = useMemo(
    () => ({ start, pause, resume, stop, reset }),
    [pause, reset, resume, start, stop]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}
