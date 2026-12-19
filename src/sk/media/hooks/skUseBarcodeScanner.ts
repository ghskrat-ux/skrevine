/** Barcode/QR scanner hook preferring native BarcodeDetector and falling back to html5-qrcode. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { skGetMediaAdapter, skStopStreamTracks } from "../adapters";
import { skDetectMediaCapabilities } from "../capabilities";
import type { SkMediaError, SkMediaFacingMode } from "../types";
import { skNormalizeMediaError } from "./skUseMediaPermissions";

export interface SkUseBarcodeScannerOptions {
  facing?: SkMediaFacingMode;
  formats?: string[];
  continuous?: boolean;
  repeatCooldownMs?: number;
  isAr?: boolean;
  onDetected: (code: string) => void;
}

interface Html5QrcodeInstance {
  start: (
    cameraConfig: { facingMode: string },
    config: { fps: number; qrbox?: { width: number; height: number } },
    onSuccess: (decodedText: string) => void,
    onFailure?: () => void
  ) => Promise<void>;
  stop: () => Promise<void>;
  clear: () => void;
}

export function skUseBarcodeScanner({
  facing = "environment",
  formats,
  continuous = false,
  repeatCooldownMs = 1200,
  isAr = true,
  onDetected,
}: SkUseBarcodeScannerOptions) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<SkMediaError | null>(null);
  const [engine, setEngine] = useState<"native" | "html5-qrcode" | "capacitor" | null>(null);

  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const continuousRef = useRef(continuous);
  continuousRef.current = continuous;
  const formatsRef = useRef(formats);
  formatsRef.current = formats;
  const lastEmitRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const html5Ref = useRef<Html5QrcodeInstance | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  const emitCode = useCallback(
    (code: string) => {
      const cleaned = code.replace(/[\u0000-\u001F\u007F]+/g, "").trim();
      if (!cleaned) return;
      if (continuousRef.current) {
        const now = Date.now();
        if (
          lastEmitRef.current.code === cleaned &&
          now - lastEmitRef.current.at < repeatCooldownMs
        ) {
          return;
        }
        lastEmitRef.current = { code: cleaned, at: now };
      }
      onDetectedRef.current(cleaned);
    },
    [repeatCooldownMs]
  );

  const stop = useCallback(async () => {
    activeRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      skStopStreamTracks(streamRef.current);
      streamRef.current = null;
    }
    const scanner = html5Ref.current;
    html5Ref.current = null;
    if (scanner) {
      try {
        await scanner.stop();
      } catch {
        // Scanner may already be stopped.
      }
      try {
        scanner.clear();
      } catch {
        // Ignore clear error.
      }
    }
    setIsScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      void stop();
    };
  }, [stop]);

  const startLive = useCallback(
    async (containerId: string, videoEl?: HTMLVideoElement | null) => {
      setError(null);
      await stop();
      const caps = skDetectMediaCapabilities();

      if (caps.isNativePlatform) {
        try {
          setEngine("capacitor");
          setIsScanning(true);
          const adapter = await skGetMediaAdapter();
          const code = await adapter.scanBarcode({ facing, formats: formatsRef.current });
          setIsScanning(false);
          if (code) emitCode(code);
          return;
        } catch (err) {
          setIsScanning(false);
          setError(skNormalizeMediaError(err, isAr));
          return;
        }
      }

      if (!caps.isSecureContext) {
        setError({
          code: "INSECURE_CONTEXT",
          message: isAr
            ? "ماسح الكاميرا يتطلب اتصالاً آمناً (HTTPS). استخدم الإدخال اليدوي أو رفع صورة."
            : "Camera scanner requires HTTPS. Use manual input or upload an image.",
          recoverable: true,
        });
        return;
      }

      if (caps.hasBarcodeDetector && videoEl && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing } },
            audio: false,
          });
          streamRef.current = stream;
          videoEl.srcObject = stream;
          await videoEl.play();
          setEngine("native");
          setIsScanning(true);
          activeRef.current = true;

          const adapter = await skGetMediaAdapter();
          const tick = async () => {
            if (!activeRef.current) return;
            try {
              const found = await adapter.scanBarcode({
                videoElement: videoEl,
                facing,
                formats: formatsRef.current,
              });
              if (found) {
                if (continuousRef.current) {
                  emitCode(found);
                } else {
                  await stop();
                  emitCode(found);
                  return;
                }
              }
            } catch {
              // Keep polling on transient frame errors.
            }
            if (activeRef.current) {
              rafRef.current = requestAnimationFrame(() => {
                void tick();
              });
            }
          };
          rafRef.current = requestAnimationFrame(() => {
            void tick();
          });
          return;
        } catch (err) {
          await stop();
          setError(skNormalizeMediaError(err, isAr));
          return;
        }
      }

      try {
        const mod = await import("html5-qrcode");
        const instance = new mod.Html5Qrcode(containerId) as unknown as Html5QrcodeInstance;
        html5Ref.current = instance;
        setEngine("html5-qrcode");
        setIsScanning(true);
        activeRef.current = true;
        await instance.start(
          { facingMode: facing },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => {
            if (!activeRef.current) return;
            if (continuousRef.current) {
              emitCode(decodedText);
            } else {
              void stop().then(() => emitCode(decodedText));
            }
          }
        );
      } catch (err) {
        await stop();
        setError(skNormalizeMediaError(err, isAr));
      }
    },
    [emitCode, facing, isAr, stop]
  );

  const scanFile = useCallback(
    async (file: File) => {
      setError(null);
      try {
        const adapter = await skGetMediaAdapter();
        const code = await adapter.scanBarcode({ file, facing, formats: formatsRef.current });
        if (code) {
          emitCode(code);
        } else {
          setError({
            code: "SCAN_FAILED",
            message: isAr
              ? "لم يتم العثور على باركود أو رمز QR في هذه الصورة."
              : "No barcode or QR code was found in this image.",
            recoverable: true,
          });
        }
      } catch (err) {
        setError(skNormalizeMediaError(err, isAr));
      }
    },
    [emitCode, facing, isAr]
  );

  const clearError = useCallback(() => setError(null), []);

  const state = useMemo(
    () => ({ isScanning, error, engine }),
    [engine, error, isScanning]
  );

  const actions = useMemo(
    () => ({ startLive, scanFile, stop, clearError }),
    [clearError, scanFile, startLive, stop]
  );

  return useMemo(() => ({ state, actions }), [actions, state]);
}
