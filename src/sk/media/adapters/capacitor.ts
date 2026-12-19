/** Native Capacitor media adapter loaded dynamically only when running in a native shell. */
import { skWebMediaAdapter } from "./web";
import type { SkMediaAdapter, SkScanBarcodeOptions, SkTakePhotoOptions } from "./types";

interface CapacitorCameraModule {
  Camera?: {
    getPhoto: (options: {
      quality?: number;
      allowEditing?: boolean;
      resultType?: string;
      source?: string;
      direction?: string;
    }) => Promise<{ webPath?: string; format?: string }>;
  };
}

interface CapacitorBarcodeModule {
  CapacitorBarcodeScanner?: {
    scanBarcode: (options: { hint?: number }) => Promise<{ ScanResult?: string }>;
  };
}

async function importOptional<T>(moduleName: string): Promise<T | null> {
  try {
    return (await import(/* @vite-ignore */ moduleName)) as T;
  } catch {
    return null;
  }
}

export const skCapacitorMediaAdapter: SkMediaAdapter = {
  kind: "capacitor",

  async scanBarcode(options?: SkScanBarcodeOptions): Promise<string | null> {
    if (options?.file) {
      return skWebMediaAdapter.scanBarcode(options);
    }
    const mod = await importOptional<CapacitorBarcodeModule>("@capacitor/barcode-scanner");
    const scanner = mod?.CapacitorBarcodeScanner;
    if (!scanner || typeof scanner.scanBarcode !== "function") {
      return skWebMediaAdapter.scanBarcode(options);
    }
    const res = await scanner.scanBarcode({ hint: 17 });
    return res?.ScanResult ?? null;
  },

  async takePhoto(options?: SkTakePhotoOptions): Promise<File | null> {
    const mod = await importOptional<CapacitorCameraModule>("@capacitor/camera");
    const camera = mod?.Camera;
    if (!camera || typeof camera.getPhoto !== "function") {
      return skWebMediaAdapter.takePhoto(options);
    }
    const photo = await camera.getPhoto({
      quality: options?.quality ?? 85,
      allowEditing: false,
      resultType: "uri",
      source: options?.source === "gallery" ? "PHOTOS" : "CAMERA",
      direction: options?.facing === "user" ? "FRONT" : "REAR",
    });
    if (!photo?.webPath) return null;
    const response = await fetch(photo.webPath);
    const blob = await response.blob();
    const ext = photo.format || "jpeg";
    return new File([blob], `photo-${Date.now()}.${ext}`, {
      type: blob.type || `image/${ext}`,
    });
  },

  openAudioStream: () => skWebMediaAdapter.openAudioStream(),
  openVideoStream: (options) => skWebMediaAdapter.openVideoStream(options),
};
