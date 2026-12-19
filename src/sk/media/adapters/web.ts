/** Web platform media adapter using native browser APIs with lazy html5-qrcode fallback. */
import { skPickAudioMimeType, skPickVideoMimeType } from "../utils/pickMimeType";
import {
  skStopStreamTracks,
  type SkMediaAdapter,
  type SkMediaStreamSession,
  type SkRecordVideoOptions,
  type SkScanBarcodeOptions,
  type SkTakePhotoOptions,
} from "./types";

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement | ImageBitmap | HTMLImageElement | File) => Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

async function scanWithNativeDetector(options?: SkScanBarcodeOptions): Promise<string | null> {
  const ctor = (globalThis as Record<string, unknown>).BarcodeDetector as
    | BarcodeDetectorConstructor
    | undefined;
  if (typeof ctor !== "function") return null;
  if (!options?.videoElement && !options?.file) return null;

  const detector = new ctor(options.formats ? { formats: options.formats } : undefined);
  if (options.videoElement) {
    const found = await detector.detect(options.videoElement);
    return found[0]?.rawValue ?? null;
  }
  if (options.file && typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(options.file);
    try {
      const found = await detector.detect(bitmap);
      return found[0]?.rawValue ?? null;
    } finally {
      bitmap.close?.();
    }
  }
  return null;
}

async function scanFileWithHtml5Qrcode(file: File): Promise<string | null> {
  const mod = await import("html5-qrcode");
  const containerId = `sk-qr-file-${Date.now()}`;
  const container = document.createElement("div");
  container.id = containerId;
  container.style.display = "none";
  document.body.appendChild(container);
  const scanner = new mod.Html5Qrcode(containerId);
  try {
    const decoded = await scanner.scanFile(file, false);
    return decoded || null;
  } finally {
    try {
      scanner.clear();
    } catch {
      // Ignore cleanup errors.
    }
    container.remove();
  }
}

function captureViaFileInput(options?: SkTakePhotoOptions): Promise<File | null> {
  if (typeof document === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    if (options?.source === "camera") {
      input.setAttribute("capture", options.facing === "user" ? "user" : "environment");
    }
    input.style.position = "fixed";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";
    document.body.appendChild(input);

    const cleanup = () => {
      window.removeEventListener("focus", onFocus);
      input.remove();
    };
    const onFocus = () => {
      window.setTimeout(() => {
        if (!input.files || input.files.length === 0) {
          cleanup();
          resolve(null);
        }
      }, 400);
    };

    input.onchange = () => {
      const file = input.files?.[0] ?? null;
      cleanup();
      resolve(file);
    };
    window.addEventListener("focus", onFocus, { once: true });
    input.click();
  });
}

export const skWebMediaAdapter: SkMediaAdapter = {
  kind: "web",

  async scanBarcode(options?: SkScanBarcodeOptions): Promise<string | null> {
    if (!options?.file && !options?.videoElement) return null;
    try {
      const nativeResult = await scanWithNativeDetector(options);
      if (nativeResult) return nativeResult;
    } catch {
      // Fallback to html5-qrcode when native BarcodeDetector fails.
    }
    if (options.file) {
      return scanFileWithHtml5Qrcode(options.file);
    }
    return null;
  },

  async takePhoto(options?: SkTakePhotoOptions): Promise<File | null> {
    return captureViaFileInput(options);
  },

  async openAudioStream(): Promise<SkMediaStreamSession> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new DOMException("MediaDevices unavailable", "NotSupportedError");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = skPickAudioMimeType() ?? "audio/mp4";
    return {
      stream,
      mimeType,
      stop: () => skStopStreamTracks(stream),
    };
  },

  async openVideoStream(options?: SkRecordVideoOptions): Promise<SkMediaStreamSession> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new DOMException("MediaDevices unavailable", "NotSupportedError");
    }
    const facingMode = options?.facing ?? "environment";
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: true,
    });
    const mimeType = skPickVideoMimeType() ?? "video/mp4";
    return {
      stream,
      mimeType,
      stop: () => skStopStreamTracks(stream),
    };
  },
};
