/** Unified platform adapter interfaces for barcode scanning, photo capture, and recording. */
import type { SkMediaFacingMode } from "../types";

export interface SkScanBarcodeOptions {
  facing?: SkMediaFacingMode;
  formats?: string[];
  videoElement?: HTMLVideoElement;
  file?: File;
}

export interface SkTakePhotoOptions {
  facing?: SkMediaFacingMode;
  source?: "camera" | "gallery";
  quality?: number;
}

export interface SkRecordAudioOptions {
  maxDurationSec?: number;
}

export interface SkRecordVideoOptions {
  facing?: SkMediaFacingMode;
  maxDurationSec?: number;
  videoBitsPerSecond?: number;
}

export interface SkMediaStreamSession {
  stream: MediaStream;
  mimeType: string;
  stop: () => void;
}

export interface SkMediaAdapter {
  readonly kind: "web" | "capacitor";
  scanBarcode: (options?: SkScanBarcodeOptions) => Promise<string | null>;
  takePhoto: (options?: SkTakePhotoOptions) => Promise<File | null>;
  openAudioStream: (options?: SkRecordAudioOptions) => Promise<SkMediaStreamSession>;
  openVideoStream: (options?: SkRecordVideoOptions) => Promise<SkMediaStreamSession>;
}

export function skStopStreamTracks(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    const tracks = typeof stream.getTracks === "function" ? stream.getTracks() : [];
    for (const track of tracks) {
      try {
        track.stop();
      } catch {
        // Track may already be stopped.
      }
    }
  } catch {
    // Ignore track teardown errors on restricted webviews.
  }
}
