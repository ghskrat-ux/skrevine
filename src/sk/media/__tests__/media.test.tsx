// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import {
  SkBarcodeField,
  SkFileField,
  SkImageField,
  skDetectMediaCapabilities,
  skExtensionFromMime,
  skGetMediaAdapter,
  skGetMediaFieldComponent,
  skHasMediaField,
  skNormalizeMediaError,
  skPickAudioMimeType,
  skPickVideoMimeType,
  skRegisterMediaField,
  skResetMediaAdapterCache,
  skUseMediaRecorder,
  skValidateFile,
} from "../index";
import { skResolveWritableFields } from "../../table/import/skUseImport";
import { skBuildBulkPatch } from "../../table/bulkEdit/skBuildBulkPatch";
import type { SkMediaFieldProps } from "../types";

const originalMediaRecorder = (globalThis as { MediaRecorder?: unknown }).MediaRecorder;
const originalNavigatorMediaDevices = Object.getOwnPropertyDescriptor(
  navigator,
  "mediaDevices"
);
const originalIsSecureContext = Object.getOwnPropertyDescriptor(
  window,
  "isSecureContext"
);
const originalBarcodeDetector = (globalThis as { BarcodeDetector?: unknown }).BarcodeDetector;
const originalCapacitor = (window as { Capacitor?: unknown }).Capacitor;
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

function mockMediaRecorder(supportedMimes: string[]) {
  const stopTrack = vi.fn();
  class MockMediaRecorder {
    static isTypeSupported = vi.fn((mime: string) => supportedMimes.includes(mime));
    stream: MediaStream;
    mimeType: string;
    state: "inactive" | "recording" | "paused" = "inactive";
    ondataavailable: ((ev: BlobEvent) => void) | null = null;
    onstop: (() => void) | null = null;

    constructor(stream: MediaStream, opts?: MediaRecorderOptions) {
      this.stream = stream;
      this.mimeType = opts?.mimeType ?? supportedMimes[0] ?? "audio/mp4";
    }

    start() {
      this.state = "recording";
      if (this.ondataavailable) {
        this.ondataavailable({
          data: new Blob(["chunk"], { type: this.mimeType }),
        } as BlobEvent);
      }
    }

    pause() {
      this.state = "paused";
    }

    resume() {
      this.state = "recording";
    }

    stop() {
      this.state = "inactive";
      if (this.onstop) this.onstop();
    }
  }

  Object.defineProperty(globalThis, "MediaRecorder", {
    value: MockMediaRecorder,
    configurable: true,
    writable: true,
  });

  return { MockMediaRecorder, stopTrack };
}

function createMockStream(stopSpy: ReturnType<typeof vi.fn>): MediaStream {
  const track = {
    stop: stopSpy,
    kind: "audio",
    enabled: true,
    readyState: "live",
  } as unknown as MediaStreamTrack;
  return {
    getTracks: () => [track],
    getAudioTracks: () => [track],
    getVideoTracks: () => [],
  } as unknown as MediaStream;
}

describe("sk/media capabilities, MIME selection & validation", () => {
  beforeEach(() => {
    skResetMediaAdapterCache();
    URL.createObjectURL = vi.fn(() => "blob:mock-preview");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalMediaRecorder === undefined) {
      delete (globalThis as { MediaRecorder?: unknown }).MediaRecorder;
    } else {
      Object.defineProperty(globalThis, "MediaRecorder", {
        value: originalMediaRecorder,
        configurable: true,
        writable: true,
      });
    }
    if (originalNavigatorMediaDevices) {
      Object.defineProperty(navigator, "mediaDevices", originalNavigatorMediaDevices);
    } else {
      delete (navigator as { mediaDevices?: unknown }).mediaDevices;
    }
    if (originalIsSecureContext) {
      Object.defineProperty(window, "isSecureContext", originalIsSecureContext);
    }
    if (originalBarcodeDetector === undefined) {
      delete (globalThis as { BarcodeDetector?: unknown }).BarcodeDetector;
    } else {
      Object.defineProperty(globalThis, "BarcodeDetector", {
        value: originalBarcodeDetector,
        configurable: true,
        writable: true,
      });
    }
    if (originalCapacitor === undefined) {
      delete (window as { Capacitor?: unknown }).Capacitor;
    } else {
      (window as { Capacitor?: unknown }).Capacitor = originalCapacitor;
    }
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("detects secure context, BarcodeDetector, and native platform accurately", () => {
    Object.defineProperty(window, "isSecureContext", {
      value: false,
      configurable: true,
    });
    delete (globalThis as { BarcodeDetector?: unknown }).BarcodeDetector;
    delete (window as { Capacitor?: unknown }).Capacitor;

    const insecureCaps = skDetectMediaCapabilities();
    expect(insecureCaps.isSecureContext).toBe(false);
    expect(insecureCaps.hasBarcodeDetector).toBe(false);
    expect(insecureCaps.isNativePlatform).toBe(false);

    Object.defineProperty(window, "isSecureContext", {
      value: true,
      configurable: true,
    });
    (globalThis as { BarcodeDetector?: unknown }).BarcodeDetector = function BarcodeDetector() {};
    (window as { Capacitor?: unknown }).Capacitor = {
      isNativePlatform: () => true,
    };

    const secureCaps = skDetectMediaCapabilities();
    expect(secureCaps.isSecureContext).toBe(true);
    expect(secureCaps.hasBarcodeDetector).toBe(true);
    expect(secureCaps.isNativePlatform).toBe(true);
  });

  it("selects MP4 on iOS Safari when WebM is unsupported and WebM on Chrome", () => {
    mockMediaRecorder(["audio/mp4;codecs=mp4a.40.2", "video/mp4"]);
    expect(skPickAudioMimeType()).toBe("audio/mp4;codecs=mp4a.40.2");
    expect(skPickVideoMimeType()).toBe("video/mp4");
    expect(skExtensionFromMime("audio/mp4;codecs=mp4a.40.2")).toBe("mp4");

    mockMediaRecorder(["audio/webm;codecs=opus", "video/webm;codecs=vp8,opus"]);
    expect(skPickAudioMimeType()).toBe("audio/webm;codecs=opus");
    expect(skPickVideoMimeType()).toBe("video/webm;codecs=vp8,opus");
    expect(skExtensionFromMime("video/webm;codecs=vp8,opus")).toBe("webm");
  });

  it("validates file MIME, extension, and maxSizeMB", () => {
    expect(
      skValidateFile(
        { name: "photo.jpg", type: "image/jpeg", size: 512 * 1024 },
        { accept: "image/*", allowedExtensions: [".jpg", ".png"], maxSizeMB: 2 }
      ).valid
    ).toBe(true);

    const badType = skValidateFile(
      { name: "doc.pdf", type: "application/pdf", size: 1024 },
      { accept: "image/*", maxSizeMB: 2 }
    );
    expect(badType.valid).toBe(false);
    expect(badType.error?.code).toBe("INVALID_TYPE");

    const badExt = skValidateFile(
      { name: "script.exe", type: "image/png", size: 1024 },
      { accept: "image/*", allowedExtensions: [".png"], maxSizeMB: 2 }
    );
    expect(badExt.valid).toBe(false);
    expect(badExt.error?.code).toBe("INVALID_EXTENSION");

    const tooLarge = skValidateFile(
      { name: "big.png", type: "image/png", size: 5 * 1024 * 1024 },
      { accept: "image/*", maxSizeMB: 1 }
    );
    expect(tooLarge.valid).toBe(false);
    expect(tooLarge.error?.code).toBe("FILE_TOO_LARGE");
  });

  it("normalizes DOM media errors cleanly", () => {
    expect(skNormalizeMediaError({ name: "NotAllowedError" }).code).toBe("PERMISSION_DENIED");
    expect(skNormalizeMediaError({ name: "NotFoundError" }).code).toBe("DEVICE_NOT_FOUND");
    expect(skNormalizeMediaError({ name: "NotReadableError" }).code).toBe("DEVICE_IN_USE");
    expect(skNormalizeMediaError({ name: "SecurityError" }).code).toBe("INSECURE_CONTEXT");
    expect(skNormalizeMediaError({ name: "NotSupportedError" }).code).toBe("NOT_SUPPORTED");
  });
});

describe("skUseMediaRecorder teardown & permission errors", () => {
  beforeEach(() => {
    skResetMediaAdapterCache();
    URL.createObjectURL = vi.fn(() => "blob:rec-preview");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalMediaRecorder === undefined) {
      delete (globalThis as { MediaRecorder?: unknown }).MediaRecorder;
    } else {
      Object.defineProperty(globalThis, "MediaRecorder", {
        value: originalMediaRecorder,
        configurable: true,
        writable: true,
      });
    }
    if (originalNavigatorMediaDevices) {
      Object.defineProperty(navigator, "mediaDevices", originalNavigatorMediaDevices);
    }
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("stops every MediaStreamTrack on unmount and reset", async () => {
    mockMediaRecorder(["audio/mp4"]);
    const stopSpy = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn(async () => createMockStream(stopSpy)) },
      configurable: true,
    });

    const { result, unmount } = renderHook(() =>
      skUseMediaRecorder({ kind: "audio", maxDurationSec: 30, isAr: false })
    );

    await act(async () => {
      await result.current.actions.start();
    });
    expect(result.current.state.status).toBe("recording");

    act(() => {
      result.current.actions.reset();
    });
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(result.current.state.status).toBe("idle");

    await act(async () => {
      await result.current.actions.start();
    });
    unmount();
    expect(stopSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("reports PERMISSION_DENIED gracefully without throwing", async () => {
    mockMediaRecorder(["audio/mp4"]);
    const deniedErr = new Error("Permission denied");
    deniedErr.name = "NotAllowedError";
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn(async () => { throw deniedErr; }) },
      configurable: true,
    });

    const { result } = renderHook(() =>
      skUseMediaRecorder({ kind: "audio", isAr: true })
    );

    await act(async () => {
      await result.current.actions.start();
    });

    expect(result.current.state.status).toBe("error");
    expect(result.current.state.error?.code).toBe("PERMISSION_DENIED");
  });
});

describe("registry, adapters & bulk/import compatibility", () => {
  afterEach(() => {
    skResetMediaAdapterCache();
    if (originalCapacitor === undefined) {
      delete (window as { Capacitor?: unknown }).Capacitor;
    } else {
      (window as { Capacitor?: unknown }).Capacitor = originalCapacitor;
    }
  });

  it("registers all default media types and allows registering custom types", () => {
    for (const type of ["file", "image", "barcode", "audio", "video", "signature"]) {
      expect(skHasMediaField(type)).toBe(true);
      expect(skGetMediaFieldComponent(type)).toBeDefined();
    }

    const CustomField: React.FC<SkMediaFieldProps> = () => <div>custom</div>;
    skRegisterMediaField("custom_nfc", CustomField);
    expect(skHasMediaField("custom_nfc")).toBe(true);
    expect(skGetMediaFieldComponent("custom_nfc")).toBe(CustomField);
  });

  it("selects web adapter by default and capacitor adapter when native", async () => {
    delete (window as { Capacitor?: unknown }).Capacitor;
    const webAdapter = await skGetMediaAdapter();
    expect(webAdapter.kind).toBe("web");

    skResetMediaAdapterCache();
    (window as { Capacitor?: unknown }).Capacitor = {
      isNativePlatform: () => true,
    };
    const nativeAdapter = await skGetMediaAdapter();
    expect(nativeAdapter.kind).toBe("capacitor");
  });

  it("excludes binary media from import & bulkEdit while keeping barcode", () => {
    const columns = [
      { key: "code", header: "Code", cellType: "barcode" as const },
      { key: "photo", header: "Photo", cellType: "image" as const },
      { key: "doc", header: "Doc", cellType: "file" as const },
      { key: "voice", header: "Voice", cellType: "audio" as const },
      { key: "clip", header: "Clip", cellType: "video" as const },
      { key: "sig", header: "Sig", cellType: "signature" as const },
      { key: "title", header: "Title", cellType: "text" as const },
    ];

    const writable = skResolveWritableFields(columns, null);
    const keys = writable.map((w) => w.key);
    expect(keys).toContain("code");
    expect(keys).toContain("title");
    expect(keys).not.toContain("photo");
    expect(keys).not.toContain("doc");
    expect(keys).not.toContain("voice");
    expect(keys).not.toContain("clip");
    expect(keys).not.toContain("sig");

    const patch = skBuildBulkPatch({
      fieldDrafts: {
        code: { enabled: true, clear: false, value: "ABC-123" },
        photo: { enabled: true, clear: false, value: "https://evil.example/a.jpg" },
      },
      writableFields: [
        { key: "code", label: "Code", labelEn: "Code", type: "barcode", required: false, cellType: "barcode" },
        { key: "photo", label: "Photo", labelEn: "Photo", type: "image", required: false, cellType: "image" },
      ],
    });
    expect(patch).toEqual({ code: "ABC-123" });
  });

  it("keeps allowTextUrlImport media out of bulkEdit patch while allowing it in import", () => {
    const columns = [
      { key: "photo", header: "Photo", cellType: "image" as const },
    ];
    const resourceDef = {
      resource: "items",
      primaryKey: "id",
      fields: {
        photo: {
          name: "photo",
          type: "image" as const,
          writable: true,
          allowTextUrlImport: true,
        },
      },
    };
    const importFields = skResolveWritableFields(columns, resourceDef);
    expect(importFields.map((f) => f.key)).toContain("photo");

    const patch = skBuildBulkPatch({
      fieldDrafts: {
        photo: { enabled: true, clear: false, value: "https://example.com/p.jpg" },
      },
      writableFields: importFields,
      resourceDefinition: resourceDef,
    });
    expect(patch).toEqual({});
  });
});

describe("media field components rendering", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders SkFileField without update loops or console errors", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const onChange = vi.fn();
    render(<SkFileField name="attachment" value={null} onChange={onChange} isAr={false} />);
    expect(screen.getByText(/Drop a file here/i)).toBeTruthy();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("renders SkImageField with separate Capture and Gallery buttons and capture attribute only on capture input", () => {
    const onChange = vi.fn();
    const { container } = render(
      <SkImageField
        name="photo"
        value={null}
        onChange={onChange}
        isAr={false}
        options={{ facing: "environment" }}
      />
    );
    expect(screen.getByRole("button", { name: /^Capture$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /From gallery/i })).toBeTruthy();

    const fileInputs = Array.from(container.querySelectorAll('input[type="file"]'));
    expect(fileInputs.length).toBe(2);
    const captureInputs = fileInputs.filter((el) => el.hasAttribute("capture"));
    expect(captureInputs.length).toBe(1);
    expect(captureInputs[0].getAttribute("capture")).toBe("environment");
  });

  it("renders SkBarcodeField value as raw text without executing HTML", async () => {
    const payload = '<img src=x onerror="window.__xss=1">';
    const onChange = vi.fn();
    const { container } = render(
      <SkBarcodeField name="barcode" value={payload} onChange={onChange} isAr={false} />
    );
    const input = screen.getByLabelText(/Barcode or QR value/i) as HTMLInputElement;
    expect(input.value).toBe(payload);
    await waitFor(() => {
      expect(container.querySelector("img")).toBeNull();
      expect((window as { __xss?: number }).__xss).toBeUndefined();
    });
  });
});
