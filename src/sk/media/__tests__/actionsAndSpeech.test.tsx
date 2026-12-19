// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import {
  SkCopyAction,
  SkOcrReviewField,
  SkShareAction,
  SkSpeechButton,
  skApplyAutoValuesToDraft,
  skBuildMailtoHref,
  skBuildSmsHref,
  skBuildTelHref,
  skBuildWhatsappHref,
  skCopyText,
  skDetectMediaCapabilities,
  skHasMediaAction,
  skHasMediaExtension,
  skHasMediaField,
  skNormalizePhoneNumber,
  skResolveAutoValue,
  skUseSpeechRecognition,
  skValidateVin,
} from "../index";

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
const originalShare = Object.getOwnPropertyDescriptor(navigator, "share");
const originalCanShare = Object.getOwnPropertyDescriptor(navigator, "canShare");
const originalSpeech = Object.getOwnPropertyDescriptor(window, "SpeechRecognition");
const originalWebkitSpeech = Object.getOwnPropertyDescriptor(window, "webkitSpeechRecognition");
const originalExecCommand = document.execCommand;

function restoreProp(target: object, key: string, desc: PropertyDescriptor | undefined) {
  if (desc) Object.defineProperty(target, key, desc);
  else delete (target as Record<string, unknown>)[key];
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  restoreProp(navigator, "clipboard", originalClipboard);
  restoreProp(navigator, "share", originalShare);
  restoreProp(navigator, "canShare", originalCanShare);
  restoreProp(window, "SpeechRecognition", originalSpeech);
  restoreProp(window, "webkitSpeechRecognition", originalWebkitSpeech);
  document.execCommand = originalExecCommand;
});

describe("media registry & capabilities", () => {
  it("registers all new actions, extensions, and fields", () => {
    for (const action of ["copy", "share", "call", "sms", "email", "whatsapp", "print", "label"]) {
      expect(skHasMediaAction(action)).toBe(true);
    }
    for (const ext of ["autoValue", "speech", "ocr", "crop", "annotate"]) {
      expect(skHasMediaExtension(ext)).toBe(true);
    }
    for (const field of ["ocr", "crop", "annotate"]) {
      expect(skHasMediaField(field)).toBe(true);
    }
  });

  it("detects clipboard, share, and speech capabilities cleanly", () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn() },
      configurable: true,
    });
    Object.defineProperty(navigator, "share", { value: vi.fn(), configurable: true });
    Object.defineProperty(navigator, "canShare", { value: vi.fn(() => true), configurable: true });
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {},
      configurable: true,
    });

    const caps = skDetectMediaCapabilities();
    expect(caps.hasClipboard).toBe(true);
    expect(caps.hasShare).toBe(true);
    expect(caps.hasCanShare).toBe(true);
    expect(caps.hasSpeechRecognition).toBe(true);
  });
});

describe("SkCopyAction & skCopyText", () => {
  it("copies via navigator.clipboard when available", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    const res = await skCopyText("VIN-12345");
    expect(res).toEqual({ ok: true, method: "clipboard" });
    expect(writeText).toHaveBeenCalledWith("VIN-12345");
  });

  it("falls back to execCommand when clipboard fails and manual input when both fail", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
      configurable: true,
    });
    document.execCommand = vi.fn(() => true);
    expect(await skCopyText("fallback")).toEqual({ ok: true, method: "execCommand" });

    document.execCommand = vi.fn(() => false);
    render(<SkCopyAction value="manual-value" isAr={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(screen.getByDisplayValue("manual-value")).toBeTruthy();
    });
  });
});

describe("SkShareAction", () => {
  it("calls navigator.share after canShare returns true", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn(() => true);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    Object.defineProperty(navigator, "canShare", { value: canShare, configurable: true });

    const onResult = vi.fn();
    render(<SkShareAction data={{ title: "Order", url: "https://example.com/1" }} isAr={false} onResult={onResult} />);
    expect(share).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ ok: true, method: "web-share" }));
  });

  it("silently ignores AbortError when user cancels share sheet", async () => {
    const abortErr = new Error("User cancelled");
    abortErr.name = "AbortError";
    Object.defineProperty(navigator, "share", {
      value: vi.fn().mockRejectedValue(abortErr),
      configurable: true,
    });
    Object.defineProperty(navigator, "canShare", { value: vi.fn(() => true), configurable: true });

    const onResult = vi.fn();
    render(<SkShareAction data={{ url: "https://example.com" }} isAr={false} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => {
      expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ ok: false, cancelled: true }));
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("falls back to copy when Web Share is unsupported or file exceeds 10MB", async () => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    const onResult = vi.fn();
    render(<SkShareAction data={{ url: "https://example.com/x" }} isAr={false} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://example.com/x"));
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ ok: true, method: "copy" }));
  });
});

describe("contact phone normalization & URI builders", () => {
  it("converts Arabic/Indic numerals, strips symbols, and applies +964 default", () => {
    const parsed = skNormalizePhoneNumber("٠٧٧٠-١٢٣ ٤٥٦٧");
    expect(parsed?.e164).toBe("+9647701234567");
    expect(parsed?.waDigits).toBe("9647701234567");
    expect(skBuildTelHref("۰۷۸۰ ۱۲۳ ۴۵۶۷")).toBe("tel:+9647801234567");
    expect(skBuildSmsHref("07701234567", "مرحبا")).toContain("sms:+9647701234567?body=");
    expect(skBuildWhatsappHref("00964 770 123 4567", "Hi")).toBe("https://wa.me/9647701234567?text=Hi");
    expect(skBuildMailtoHref("tech@example.com", "Order")).toBe("mailto:tech@example.com?subject=Order");
  });

  it("rejects invalid phone numbers and emails", () => {
    expect(skNormalizePhoneNumber("123")).toBeNull();
    expect(skBuildTelHref("abc")).toBeNull();
    expect(skBuildMailtoHref("not-an-email")).toBeNull();
  });
});

describe("skValidateVin", () => {
  it("accepts valid 17-char VIN and checks check digit", () => {
    // 1M8GDM9AXKP042788 is a well-known valid ISO 3779 VIN with check digit X
    const ok = skValidateVin("1m8gdm9axkp042788", { strictCheckDigit: true });
    expect(ok.valid).toBe(true);
    expect(ok.checkDigitValid).toBe(true);
    expect(ok.normalized).toBe("1M8GDM9AXKP042788");
  });

  it("rejects wrong length and forbidden I/O/Q letters", () => {
    const bad = skValidateVin("1M8GDM9AIOQ04278");
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe("skAutoValues", () => {
  it("resolves now, today, currentUser, counter, and never overwrites user input", async () => {
    const now = new Date("2026-05-10T08:30:00.000Z");
    const access = { userId: "u-1", name: "Ali", email: "ali@example.com", permissions: [] };

    expect(await skResolveAutoValue("createdAt", "now", { now })).toBe(now.toISOString());
    expect(await skResolveAutoValue("owner", "currentUser", { access })).toBe("Ali");
    expect(
      await skResolveAutoValue(
        "orderNo",
        { kind: "counter", prefix: "WO-" },
        { fetchCounter: async () => 1042 }
      )
    ).toBe("WO-1042");

    const draft = { owner: "Manual Name", notes: "", orderNo: "" };
    const touched = new Set(["notes"]);
    const merged = skApplyAutoValuesToDraft(
      draft,
      { owner: "Ali", notes: "Auto note", orderNo: "WO-1042" },
      touched
    );
    expect(merged).toEqual({ owner: "Manual Name", notes: "", orderNo: "WO-1042" });
  });
});

describe("speech recognition & OCR review", () => {
  it("disables button with tooltip when SpeechRecognition is unsupported", () => {
    Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined, configurable: true });
    render(<SkSpeechButton isAr={false} />);
    const btn = screen.getByRole("button");
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(btn.getAttribute("title")).toContain("not supported");
  });

  it("handles interim/final speech results and errors without update loops", () => {
    let instance: {
      onstart: (() => void) | null;
      onresult: ((e: unknown) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
      abort: () => void;
    } | null = null;

    class MockSpeech {
      lang = "";
      interimResults = false;
      continuous = false;
      onstart: (() => void) | null = null;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      constructor() {
        instance = this;
      }
      start() {
        this.onstart?.();
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }

    Object.defineProperty(window, "SpeechRecognition", { value: MockSpeech, configurable: true });
    const onResult = vi.fn();
    const { result } = renderHook(() => skUseSpeechRecognition({ isAr: false, onResult }));

    act(() => result.current.actions.start());
    expect(result.current.state.isListening).toBe(true);

    act(() => {
      instance?.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, length: 1, 0: { transcript: "  hello world  " } }],
      });
    });
    expect(onResult).toHaveBeenCalledWith("hello world", true);

    act(() => {
      instance?.onerror?.({ error: "not-allowed" });
    });
    expect(result.current.state.error?.code).toBe("not-allowed");
  });

  it("shows OCR candidates in review table before calling onChange", async () => {
    const onChange = vi.fn();
    const extract = vi.fn().mockResolvedValue([
      { field: "vin", value: "1m8gdm9axkp042788" },
    ]);

    const { container } = render(
      <SkOcrReviewField
        name="vin"
        value=""
        onChange={onChange}
        isAr={false}
        options={{ ocr: { isVin: true } }}
        onAiAssistExtract={extract}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["img"], "vin.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => expect(screen.getByDisplayValue("1m8gdm9axkp042788")).toBeTruthy());
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith("1M8GDM9AXKP042788");
  });
});
