// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import React, { useRef } from "react";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import {
  SkScanButton,
  skResolveScanTarget,
  skSanitizeScannedValue,
  skUseScanTarget,
  skUseTableScanBinding,
} from "../targets";
import { skUseUpload } from "../hooks/skUseUpload";
import { skResolveEffectiveMaxSizeMB } from "../utils/validateFile";
import { SkFileField } from "../fields/SkFileField";
import { SkImageField } from "../fields/SkImageField";
import { SkAudioField } from "../fields/SkAudioField";
import { SkVideoField } from "../fields/SkVideoField";
import { SkSignatureField } from "../fields/SkSignatureField";
import { SkSearchInput } from "../../table/features/search/SkSearchInput";
import { SkColumnFilterInput } from "../../table/features/filters/SkColumnFilterRow";
import type { SkUseFiltersReturn } from "../../table/core/types";

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;
const originalFetch = globalThis.fetch;
const originalXHR = globalThis.XMLHttpRequest;

interface SampleRow {
  id: number;
  code: string;
  name: string;
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: 101, code: "SKU-001", name: "Item One" },
  { id: 102, code: "SKU-002", name: "Item Two" },
];

describe("sk/media/targets — sanitization and all destination types", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("trims whitespace and strips control chars without executing HTML", () => {
    const raw = "  \u0000<script>alert(1)</script>\n\t  ";
    expect(skSanitizeScannedValue(raw)).toBe("<script>alert(1)</script>");
  });

  it("handles field target in replace and append modes", () => {
    const onSetValue = vi.fn();

    const replaced = skResolveScanTarget(
      "  ABC-123  ",
      { type: "field", targetKey: "code", mode: "replace", onSetValue },
      { currentValue: "OLD-000" }
    );
    expect(replaced.applied).toBe(true);
    expect(replaced.actionTaken).toBe("updated_field");
    expect(replaced.nextValue).toBe("ABC-123");
    expect(onSetValue).toHaveBeenCalledWith("ABC-123", "code");

    const appended = skResolveScanTarget(
      "XYZ-999",
      { type: "field", targetKey: "notes", mode: "append", appendSeparator: ", ", onSetValue },
      { currentValue: "ABC-123" }
    );
    expect(appended.nextValue).toBe("ABC-123, XYZ-999");
    expect(onSetValue).toHaveBeenLastCalledWith("ABC-123, XYZ-999", "notes");
  });

  it("handles search target and columnFilter target", () => {
    const setSearch = vi.fn();
    const searchRes = skResolveScanTarget("  QR-77  ", {
      type: "search",
      onSetValue: setSearch,
    });
    expect(searchRes.actionTaken).toBe("updated_search");
    expect(setSearch).toHaveBeenCalledWith("QR-77", undefined);

    const setFilter = vi.fn();
    const filterRes = skResolveScanTarget("  BAR-88  ", {
      type: "columnFilter",
      targetKey: "barcode",
      onSetValue: setFilter,
    });
    expect(filterRes.actionTaken).toBe("updated_filter");
    expect(setFilter).toHaveBeenCalledWith("BAR-88", "barcode");
  });

  it("handles lookup match with openRow, select, focus, and none", () => {
    const onOpenRow = vi.fn();
    const onSelectRow = vi.fn();
    const onFocusRow = vi.fn();

    const r1 = skResolveScanTarget("  sku-001 ", {
      type: "lookup",
      matchKey: "code",
      rows: SAMPLE_ROWS,
      onMatch: "openRow",
      onOpenRow,
    });
    expect(r1.matched).toBe(true);
    expect(r1.matchedId).toBe(101);
    expect(onOpenRow).toHaveBeenCalledWith(SAMPLE_ROWS[0], 101);

    skResolveScanTarget("SKU-002", {
      type: "lookup",
      matchKey: "code",
      rows: SAMPLE_ROWS,
      onMatch: "select",
      onSelectRow,
    });
    expect(onSelectRow).toHaveBeenCalledWith(SAMPLE_ROWS[1], 102);

    skResolveScanTarget("SKU-002", {
      type: "lookup",
      matchKey: "code",
      rows: SAMPLE_ROWS,
      onMatch: "focus",
      onFocusRow,
    });
    expect(onFocusRow).toHaveBeenCalledWith(SAMPLE_ROWS[1], 102);

    const rNone = skResolveScanTarget("SKU-001", {
      type: "lookup",
      matchKey: "code",
      rows: SAMPLE_ROWS,
      onMatch: "none",
      onOpenRow,
    });
    expect(rNone.matched).toBe(true);
    expect(onOpenRow).toHaveBeenCalledTimes(1);
  });

  it("handles non-matching lookup value with alert or createRow fallback", () => {
    const onNoMatchAlert = vi.fn();
    const onAddRow = vi.fn();

    const alertRes = skResolveScanTarget(
      "MISSING-404",
      {
        type: "lookup",
        matchKey: "code",
        rows: SAMPLE_ROWS,
        onNoMatch: "alert",
        onNoMatchAlert,
      },
      { isAr: false }
    );
    expect(alertRes.matched).toBe(false);
    expect(alertRes.actionTaken).toBe("no_match_alert");
    expect(alertRes.message).toContain("MISSING-404");
    expect(onNoMatchAlert).toHaveBeenCalledTimes(1);

    const createRes = skResolveScanTarget(
      "NEW-999",
      {
        type: "lookup",
        matchKey: "code",
        rows: SAMPLE_ROWS,
        onNoMatch: "createRow",
        onAddRow,
      },
      { isAr: false }
    );
    expect(createRes.matched).toBe(false);
    expect(createRes.actionTaken).toBe("no_match_create");
    expect(onAddRow).toHaveBeenCalledWith("NEW-999", undefined);
  });

  it("handles addRow and callback targets", () => {
    const onAddRow = vi.fn();
    const addRes = skResolveScanTarget("LOT-55", {
      type: "addRow",
      targetKey: "lot",
      onAddRow,
    });
    expect(addRes.actionTaken).toBe("added_row");
    expect(onAddRow).toHaveBeenCalledWith("LOT-55", "lot");

    const onCallback = vi.fn();
    const cbRes = skResolveScanTarget("RAW-77", {
      type: "callback",
      onCallback,
    });
    expect(cbRes.actionTaken).toBe("callback");
    expect(onCallback).toHaveBeenCalledWith("RAW-77", expect.objectContaining({ sanitizedCode: "RAW-77" }));
  });

  it("supports continuous scanning without closing the sheet and tracks scannedCount", () => {
    const received: string[] = [];
    const { result } = renderHook(() =>
      skUseScanTarget({
        target: {
          type: "addRow",
          continuous: true,
          onAddRow: (code) => received.push(code),
        },
        isAr: false,
      })
    );

    act(() => {
      result.current.actions.open();
    });
    expect(result.current.state.isOpen).toBe(true);

    act(() => {
      result.current.actions.handleScanned("ITEM-1");
      result.current.actions.handleScanned("ITEM-2");
      result.current.actions.handleScanned("  ITEM-3  ");
    });

    expect(result.current.state.isOpen).toBe(true);
    expect(result.current.state.scannedCount).toBe(3);
    expect(result.current.state.lastCode).toBe("ITEM-3");
    expect(received).toEqual(["ITEM-1", "ITEM-2", "ITEM-3"]);
  });

  it("binds search, column filters, and lookup cleanly via skUseTableScanBinding", () => {
    const onSetSearch = vi.fn();
    const onSetFilter = vi.fn();
    const onOpenRow = vi.fn();

    const { result } = renderHook(() =>
      skUseTableScanBinding({
        searchValue: "",
        onSetSearch,
        getFilterValue: () => "",
        onSetFilter,
        rows: SAMPLE_ROWS,
        matchKey: "code",
        onOpenRow,
      })
    );

    skResolveScanTarget("FIND-ME", result.current.searchTarget);
    expect(onSetSearch).toHaveBeenCalledWith("FIND-ME");

    skResolveScanTarget("COL-42", result.current.getColumnFilterTarget("barcode"));
    expect(onSetFilter).toHaveBeenCalledWith("barcode", "COL-42", "contains");

    skResolveScanTarget("SKU-001", result.current.lookupTarget);
    expect(onOpenRow).toHaveBeenCalledWith(SAMPLE_ROWS[0], 101);
  });

  it("attaches SkScanButton to targetRef and renders scan buttons inside search and column filter when enabled", () => {
    const Harness: React.FC = () => {
      const ref = useRef<HTMLInputElement | null>(null);
      return (
        <div>
          <input ref={ref} aria-label="SKU field" defaultValue="" />
          <SkScanButton targetRef={ref} targetKey="sku" isAr={false} />
        </div>
      );
    };
    render(<Harness />);
    expect(screen.getByRole("button", { name: /Scan barcode/i })).toBeTruthy();
    cleanup();

    render(
      <SkSearchInput
        value=""
        onChange={vi.fn()}
        onClear={vi.fn()}
        isAr={false}
        enableScan
      />
    );
    expect(screen.getByRole("button", { name: /Scan barcode/i })).toBeTruthy();
    cleanup();

    const mockFilters: SkUseFiltersReturn = {
      schema: { code: { type: "text", scan: true } },
      serverSchema: null,
      activeSource: "manual",
      values: {},
      crudFilters: [],
      activeCount: 0,
      hasColumnFilter: () => true,
      getColumnConfig: () => ({ type: "text", scan: true }),
      getColumnState: () => undefined,
      setColumnFilter: vi.fn(),
      setColumnOperator: vi.fn(),
      replaceAllValues: vi.fn(),
      clearColumnFilter: vi.fn(),
      clearAllFilters: vi.fn(),
    };
    render(
      <SkColumnFilterInput
        field="code"
        config={{ type: "text", scan: true }}
        skFilters={mockFilters}
        isAr={false}
      />
    );
    expect(screen.getByRole("button", { name: /Scan barcode/i })).toBeTruthy();
  });
});

describe("skUseUpload — configurable storage providers", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:inline-mock");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    globalThis.fetch = originalFetch;
    globalThis.XMLHttpRequest = originalXHR;
  });

  it("uses inline provider without calling network APIs and rejects oversized files", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const { result } = renderHook(() =>
      skUseUpload({
        storage: { provider: "inline", maxSizeMB: 0.001 },
        isAr: false,
      })
    );

    const smallBlob = new Blob(["ok"], { type: "text/plain" });
    let uploaded: unknown = null;
    await act(async () => {
      uploaded = await result.current.actions.upload(smallBlob, {
        name: "note.txt",
        mime: "text/plain",
        size: smallBlob.size,
      });
    });
    expect(uploaded).toEqual({
      url: "blob:inline-mock",
      name: "note.txt",
      mime: "text/plain",
      size: smallBlob.size,
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    const bigBlob = new Blob([new Uint8Array(4096)], { type: "text/plain" });
    let rejected: unknown = "unset";
    await act(async () => {
      rejected = await result.current.actions.upload(bigBlob, {
        name: "big.txt",
        mime: "text/plain",
        size: bigBlob.size,
      });
    });
    expect(rejected).toBeNull();
    expect(result.current.state.error?.code).toBe("FILE_TOO_LARGE");
  });

  it("uses server provider sending pathTemplate and access hints and returning metadata ref only", async () => {
    const captured: { pathTemplate: FormDataEntryValue | null; access: FormDataEntryValue | null } = {
      pathTemplate: null,
      access: null,
    };
    class MockXHR {
      status = 200;
      responseText = JSON.stringify({
        ok: true,
        data: {
          url: "https://cdn.example.com/server/final-path.png",
          name: "photo.png",
          mime: "image/png",
          size: 5,
        },
      });
      upload: { onprogress: ((ev: ProgressEvent) => void) | null } = { onprogress: null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open() {}
      setRequestHeader() {}
      abort() {}
      send(body: FormData) {
        captured.pathTemplate = body.get("pathTemplate");
        captured.access = body.get("access");
        this.onload?.();
      }
    }
    globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

    const { result } = renderHook(() =>
      skUseUpload({
        storage: {
          provider: "server",
          uploadUrl: "/api/uploads",
          pathTemplate: "receipts/{year}/{uuid}.{ext}",
          access: "private",
        },
        isAr: false,
      })
    );

    const blob = new Blob(["12345"], { type: "image/png" });
    let res: unknown = null;
    await act(async () => {
      res = await result.current.actions.upload(blob, {
        name: "photo.png",
        mime: "image/png",
        size: 5,
      });
    });

    expect(captured.pathTemplate).toBe("receipts/{year}/{uuid}.{ext}");
    expect(captured.access).toBe("private");
    expect(res).toEqual({
      url: "https://cdn.example.com/server/final-path.png",
      name: "photo.png",
      mime: "image/png",
      size: 5,
    });
  });

  it("uses signedUrl provider with presign POST then direct PUT returning metadata ref only", async () => {
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        data: {
          uploadUrl: "https://storage.example.com/signed-put-url",
          method: "PUT",
          headers: { "x-amz-acl": "private" },
          media: {
            url: "https://cdn.example.com/private/doc.pdf",
            name: "doc.pdf",
            mime: "application/pdf",
            size: 4,
          },
        },
      }),
    }));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const openedCalls: Array<{ method: string; url: string }> = [];
    class MockXHR {
      status = 200;
      responseText = "";
      upload: { onprogress: ((ev: ProgressEvent) => void) | null } = { onprogress: null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open(method: string, url: string) {
        openedCalls.push({ method, url });
      }
      setRequestHeader() {}
      abort() {}
      send() {
        this.onload?.();
      }
    }
    globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

    const { result } = renderHook(() =>
      skUseUpload({
        storage: {
          provider: "signedUrl",
          uploadUrl: "/api/uploads/presign",
          pathTemplate: "docs/{uuid}.{ext}",
          access: "private",
        },
        isAr: false,
      })
    );

    const blob = new Blob(["test"], { type: "application/pdf" });
    let res: unknown = null;
    await act(async () => {
      res = await result.current.actions.upload(blob, {
        name: "doc.pdf",
        mime: "application/pdf",
        size: 4,
      });
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(openedCalls).toEqual([
      { method: "PUT", url: "https://storage.example.com/signed-put-url" },
    ]);
    expect(res).toEqual({
      url: "https://cdn.example.com/private/doc.pdf",
      name: "doc.pdf",
      mime: "application/pdf",
      size: 4,
    });
  });

  it("enforces the stricter (smaller) maxSizeMB across options.maxSizeMB and storage.maxSizeMB", async () => {
    expect(skResolveEffectiveMaxSizeMB(15, 10, 25)).toBe(10);
    expect(skResolveEffectiveMaxSizeMB(5, 10, 25)).toBe(5);
    expect(skResolveEffectiveMaxSizeMB(8, undefined, 25)).toBe(8);
    expect(skResolveEffectiveMaxSizeMB(undefined, 12, 25)).toBe(12);
    expect(skResolveEffectiveMaxSizeMB(undefined, undefined, 25)).toBe(25);
    expect(skResolveEffectiveMaxSizeMB(0, -1, 25)).toBe(25);

    const { result } = renderHook(() =>
      skUseUpload({
        maxSizeMB: 0.001,
        storage: { provider: "inline", maxSizeMB: 10 },
        isAr: false,
      })
    );
    const bigBlob = new Blob([new Uint8Array(4096)], { type: "text/plain" });
    let rejected: unknown = "unset";
    await act(async () => {
      rejected = await result.current.actions.upload(bigBlob, {
        name: "big.txt",
        mime: "text/plain",
        size: bigBlob.size,
      });
    });
    expect(rejected).toBeNull();
    expect(result.current.state.error?.code).toBe("FILE_TOO_LARGE");

    const fields = [
      SkFileField,
      SkImageField,
      SkAudioField,
      SkVideoField,
      SkSignatureField,
    ];
    for (const Field of fields) {
      render(
        <Field
          name="test_field"
          value={null}
          onChange={vi.fn()}
          isAr={false}
          options={{ maxSizeMB: 15, storage: { provider: "inline", maxSizeMB: 10 } }}
        />
      );
      expect(screen.getByText("Max 10 MB")).toBeTruthy();
      cleanup();

      render(
        <Field
          name="test_field"
          value={null}
          onChange={vi.fn()}
          isAr={false}
          options={{ maxSizeMB: 5, storage: { provider: "inline", maxSizeMB: 10 } }}
        />
      );
      expect(screen.getByText("Max 5 MB")).toBeTruthy();
      cleanup();
    }
  });
});
