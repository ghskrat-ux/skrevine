/** Runtime media capability detection with safe MIME selection. */
import type { SkMediaCapabilities } from "./types";
import { skPickAudioMimeType, skPickVideoMimeType } from "./utils/pickMimeType";

interface GlobalWithCapacitor {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
}

export function skIsNativeCapacitorPlatform(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as unknown as GlobalWithCapacitor;
  try {
    return Boolean(win.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function skDetectIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isTouchMac =
    typeof navigator.platform === "string" &&
    navigator.platform === "MacIntel" &&
    (navigator.maxTouchPoints ?? 0) > 1;
  return isAppleMobile || isTouchMac;
}

export function skDetectStandalonePWA(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  const mq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(display-mode: standalone)").matches
      : false;
  return Boolean(nav?.standalone || mq);
}

export function skHasSecureContext(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.isSecureContext === "boolean") {
    return window.isSecureContext;
  }
  const host = window.location?.hostname ?? "";
  return (
    window.location?.protocol === "https:" ||
    host === "localhost" ||
    host === "127.0.0.1"
  );
}

export function skDetectMediaCapabilities(): SkMediaCapabilities {
  const isSecureContext = skHasSecureContext();
  const isNativePlatform = skIsNativeCapacitorPlatform();
  const isIOS = skDetectIOS();
  const isStandalonePWA = skDetectStandalonePWA();

  const hasNavigator = typeof navigator !== "undefined";
  const hasMediaDevices =
    hasNavigator &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function");

  const hasMediaRecorder = typeof MediaRecorder !== "undefined";
  const hasBarcodeDetector =
    typeof globalThis !== "undefined" &&
    "BarcodeDetector" in globalThis &&
    typeof (globalThis as Record<string, unknown>).BarcodeDetector === "function";

  const hasFileCapture = (() => {
    if (typeof document === "undefined") return false;
    const input = document.createElement("input");
    return "capture" in input;
  })();

  const hasClipboard =
    hasNavigator &&
    Boolean(navigator.clipboard && typeof navigator.clipboard.writeText === "function");
  const hasShare = hasNavigator && typeof navigator.share === "function";
  const hasCanShare = hasNavigator && typeof navigator.canShare === "function";
  const hasSpeechRecognition =
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );
  const hasPrint = typeof window !== "undefined" && typeof window.print === "function";
  const hasGeolocation =
    hasNavigator &&
    Boolean(navigator.geolocation && typeof navigator.geolocation.getCurrentPosition === "function");

  return {
    isSecureContext,
    isNativePlatform,
    isIOS,
    isStandalonePWA,
    hasMediaDevices,
    hasCamera: hasMediaDevices || isNativePlatform,
    hasMicrophone: hasMediaDevices || isNativePlatform,
    hasMediaRecorder,
    hasBarcodeDetector,
    hasFileCapture,
    supportedAudioMime: skPickAudioMimeType(),
    supportedVideoMime: skPickVideoMimeType(),
    hasClipboard,
    hasShare,
    hasCanShare,
    hasSpeechRecognition,
    hasPrint,
    hasGeolocation,
  };
}
