/** React render and effect loop regression tests for App and the unified relational workspace views. */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Refine } from "@refinedev/core";

vi.mock("firebase/auth", () => ({
  getAuth: () => ({ currentUser: null, authStateReady: async () => {} }),
  GoogleAuthProvider: class {},
  signInWithPopup: vi.fn(),
  signOut: vi.fn(async () => {}),
  onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
    cb({
      uid: "usr-admin",
      email: "admin@workshop.local",
      displayName: "Admin",
      getIdToken: async () => "test-token",
    });
    return () => {};
  },
}));

vi.mock("../../../lib/firebase", () => ({
  auth: { currentUser: null, authStateReady: async () => {} },
  googleAuthProvider: {},
  signInWithGoogle: vi.fn(),
  logOut: vi.fn(async () => {}),
  getFreshIdToken: vi.fn(async () => "test-token"),
  authFetch: vi.fn(),
}));

import App from "../../../App";
import { UnifiedRecordsView } from "../../../workspace/UnifiedRecordsView";
import { RelatedTableView } from "../../../workspace/RelatedTableView";
import { MediaToolsPanel } from "../../../workspace/MediaToolsPanel";
import {
  SkBulkEditModal,
  SkDataTable,
  SkImportWizard,
  skUseBulkEdit,
  skUseImport,
} from "../index";
import { dataProvider } from "../../../providers/dataProvider";
import { authProvider } from "../../../providers/authProvider";
import { accessControlProvider } from "../../../providers/accessControlProvider";
import { notificationProvider } from "../../../providers/notificationProvider";
import { i18nProvider } from "../../../providers/i18nProvider";
import { routerProvider } from "../../../providers/routerProvider";

function installDomShim() {
  class FakeNode {
    nodeType = 1;
    childNodes: FakeNode[] = [];
    parentNode: FakeNode | null = null;
    ownerDocument: unknown = null;
    style: Record<string, string> = {};
    dataset: Record<string, string> = {};
    tagName = "DIV";
    nodeName = "DIV";
    textContent = "";
    private attrs = new Map<string, string>();
    private listeners = new Map<string, Set<Function>>();
    constructor(tag = "DIV", nodeType = 1) {
      this.tagName = tag.toUpperCase();
      this.nodeName = this.tagName;
      this.nodeType = nodeType;
    }
    get options() {
      return this.childNodes.filter((c) => c.tagName === "OPTION");
    }
    get firstChild() {
      return this.childNodes[0] ?? null;
    }
    get lastChild() {
      return this.childNodes[this.childNodes.length - 1] ?? null;
    }
    get nextSibling(): FakeNode | null {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx >= 0 ? this.parentNode.childNodes[idx + 1] ?? null : null;
    }
    appendChild(child: FakeNode) {
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(child: FakeNode, ref: FakeNode | null) {
      child.parentNode = this;
      if (!ref) {
        this.childNodes.push(child);
        return child;
      }
      const idx = this.childNodes.indexOf(ref);
      if (idx === -1) this.childNodes.push(child);
      else this.childNodes.splice(idx, 0, child);
      return child;
    }
    removeChild(child: FakeNode) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) this.childNodes.splice(idx, 1);
      child.parentNode = null;
      return child;
    }
    setAttribute(k: string, v: string) {
      this.attrs.set(k, String(v));
    }
    removeAttribute(k: string) {
      this.attrs.delete(k);
    }
    getAttribute(k: string) {
      return this.attrs.get(k) ?? null;
    }
    addEventListener(type: string, fn: Function) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type)!.add(fn);
    }
    removeEventListener(type: string, fn: Function) {
      this.listeners.get(type)?.delete(fn);
    }
    dispatchEvent() {
      return true;
    }
    getBoundingClientRect() {
      return { width: 960, height: 600, top: 0, left: 0, right: 960, bottom: 600 };
    }
    contains(other: FakeNode | null) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    closest() {
      return null;
    }
    focus() {}
    blur() {}
  }

  const storage = new Map<string, string>();
  const docListeners = new Map<string, Set<Function>>();
  const winListeners = new Map<string, Set<Function>>();
  const body = new FakeNode("BODY");
  const head = new FakeNode("HEAD");
  const docEl = new FakeNode("HTML");
  docEl.appendChild(head);
  docEl.appendChild(body);

  const fakeDoc: Record<string, unknown> = {
    nodeType: 9,
    documentElement: docEl,
    body,
    head,
    createElement: (tag: string) => {
      const el = new FakeNode(tag, 1);
      el.ownerDocument = fakeDoc;
      return el;
    },
    createElementNS: (_ns: string, tag: string) => {
      const el = new FakeNode(tag, 1);
      el.ownerDocument = fakeDoc;
      return el;
    },
    createTextNode: (text: string) => {
      const n = new FakeNode("#text", 3);
      n.textContent = text;
      n.ownerDocument = fakeDoc;
      return n;
    },
    createComment: (text: string) => {
      const n = new FakeNode("#comment", 8);
      n.textContent = text;
      n.ownerDocument = fakeDoc;
      return n;
    },
    addEventListener: (t: string, fn: Function) => {
      if (!docListeners.has(t)) docListeners.set(t, new Set());
      docListeners.get(t)!.add(fn);
    },
    removeEventListener: (t: string, fn: Function) => docListeners.get(t)?.delete(fn),
    activeElement: body,
  };
  body.ownerDocument = fakeDoc;

  class FakeIFrame extends FakeNode {}
  const fakeWin: Record<string, unknown> = {
    document: fakeDoc,
    HTMLIFrameElement: FakeIFrame,
    HTMLElement: FakeNode,
    Element: FakeNode,
    Node: FakeNode,
    location: { href: "http://localhost:3000/", pathname: "/", search: "", hash: "" },
    history: { replaceState: () => {}, pushState: () => {} },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
      clear: () => storage.clear(),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
    },
    addEventListener: (t: string, fn: Function) => {
      if (!winListeners.has(t)) winListeners.set(t, new Set());
      winListeners.get(t)!.add(fn);
    },
    removeEventListener: (t: string, fn: Function) => winListeners.get(t)?.delete(fn),
    getComputedStyle: () => ({ direction: "rtl" }),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    innerWidth: 1024,
    innerHeight: 768,
  };
  fakeDoc.defaultView = fakeWin;

  class FakeResizeObserver {
    private cb: (entries: Array<{ contentRect: { width: number } }>) => void;
    constructor(cb: (entries: Array<{ contentRect: { width: number } }>) => void) {
      this.cb = cb;
    }
    observe() {
      this.cb([{ contentRect: { width: 960 } }]);
    }
    disconnect() {}
  }

  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    window: fakeWin,
    document: fakeDoc,
    ResizeObserver: FakeResizeObserver,
    HTMLElement: FakeNode,
    HTMLIFrameElement: FakeIFrame,
    SVGElement: FakeNode,
    Element: FakeNode,
    Node: FakeNode,
  });

  return { fakeDoc, body, storage };
}

describe("React mount & effect stability", () => {
  let dom: ReturnType<typeof installDomShim>;

  beforeAll(() => {
    dom = installDomShim();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        let body: unknown = { ok: true, data: [], meta: { total: 0, next: null } };
        if (url.includes("/auth/me")) {
          body = { ok: true, data: { userId: "usr-admin", name: "Admin", role: "admin", permissions: ["*"], deny: [] } };
        } else if (url.includes("/suggest/")) {
          body = { ok: true, data: [{ id: 1, table: "work_orders", title: "WO-2026-001", subtitle: "Service 1", badge: "مفتوح", match: "WO-2026-001" }] };
        } else if (url.includes("/query/unified")) {
          body = {
            ok: true,
            data: {
              groups: [
                {
                  table: "work_orders",
                  label: "أوامر الشغل",
                  labelEn: "Work Orders",
                  total: 1,
                  rows: [{ id: 1, orderNo: "WO-2026-001", title: "Service 1", status: "open", totalCost: 150000, dueDate: "2026-12-20", urgent: true }],
                },
              ],
              total: 1,
            },
            meta: { total: 1, page: 1, pageSize: 10 },
          };
        } else if (url.includes("/query/")) {
          body = {
            ok: true,
            data: {
              rows: [{ id: 1, plateNumber: "Baghdad 123", vin: "1M8GDM9AXKP042788", make: "Toyota", model: "Camry", year: 2023, customerId: 1 }],
              total: 1,
            },
            meta: { total: 1, page: 1, pageSize: 10 },
          };
        } else if (url.includes("/resources/")) {
          body = {
            ok: true,
            data: {
              resource: "records",
              primaryKey: "id",
              fields: {
                id: { name: "id", type: "int", read: true, write: false, filterable: ["eq"], sortable: true },
                title: { name: "title", type: "string", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
                status: { name: "status", type: "string", read: true, write: true, filterable: ["eq", "in"], sortable: true },
              },
            },
          };
        } else {
          body = {
            ok: true,
            data: [
              {
                id: 1,
                orderNo: "WO-2026-001",
                title: "Service 1",
                status: "open",
                priority: "high",
                urgent: true,
                laborHours: 2,
                totalCost: 150000,
                dueDate: "2026-12-20",
                vin: "1M8GDM9AXKP042788",
                customerName: "Ali",
                customerPhone: "07701234567",
                customerEmail: "ali@example.iq",
                branchName: "Karrada",
                vehiclePlate: "Baghdad 123",
                vehicleLabel: "Toyota Camry 2023",
                catalogUrl: "https://example.iq",
                photo: { url: "/demo-media/car-1.svg", name: "car.svg", mime: "image/svg+xml", size: 572 },
                attachment: { url: "/demo-media/report.pdf", name: "report.pdf", mime: "application/pdf", size: 599 },
                voiceNote: { url: "/demo-media/voice-note.mp3", name: "voice.mp3", mime: "audio/mpeg", size: 8490, duration: 2 },
                videoClip: { url: "/demo-media/inspection-clip.mp4", name: "clip.mp4", mime: "video/mp4", size: 29696, duration: 2 },
                signature: { url: "/demo-media/sig-1.svg", name: "sig.svg", mime: "image/svg+xml", size: 380 },
                location: { lat: 33.3152, lng: 44.3661, accuracy: 14, timestamp: 1766188800000 },
              },
            ],
            meta: { total: 1, next: null },
          };
        }
        return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
      })
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("mounts App, UnifiedRecordsView, RelatedTableView, MediaToolsPanel, and SkDataTable with zero update depth errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrap = (node: React.ReactNode) => (
      <Refine
        dataProvider={dataProvider}
        authProvider={authProvider}
        accessControlProvider={accessControlProvider}
        notificationProvider={notificationProvider}
        i18nProvider={i18nProvider}
        routerProvider={routerProvider}
        resources={[{ name: "records" }, { name: "workOrders" }, { name: "vehicles" }, { name: "customers" }, { name: "branches" }]}
        options={{ syncWithLocation: false, disableTelemetry: true }}
      >
        {node}
      </Refine>
    );

    const views: React.ReactNode[] = [
      <App key="app" />,
      wrap(<UnifiedRecordsView key="uni" isAr />),
      wrap(<RelatedTableView key="rel" resource="vehicles" title="Vehicles" subtitle="Sub" createLabel="Add" isAr={false} />),
      wrap(<MediaToolsPanel key="lab" isAr />),
      wrap(<SkDataTable key="local" columns={[{ key: "id", header: "ID" }, { key: "title", header: "Title" }]} data={[{ id: 1, title: "Hello" }]} persistKey="test_local_persist" />),
    ];

    for (const view of views) {
      const host = dom.fakeDoc.createElement as (t: string) => any;
      const root = createRoot(host("div"));
      await act(async () => {
        root.render(view);
        await new Promise((r) => setTimeout(r, 40));
      });
      await act(async () => {
        root.unmount();
      });
    }

    const StandaloneModalsHarness: React.FC = () => {
      const imp = skUseImport({ enabled: true, columns: [{ key: "id", header: "ID" }, { key: "title", header: "Title" }], localRows: [{ id: 1, title: "Hello" }] });
      const bulk = skUseBulkEdit({ enabled: true, columns: [{ key: "id", header: "ID" }, { key: "title", header: "Title" }], selectedKeys: ["1"] });
      React.useEffect(() => {
        imp.actions.open();
        bulk.actions.open();
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return (
        <>
          <SkImportWizard enabled={imp.enabled} state={imp.state} actions={imp.actions} />
          <SkBulkEditModal enabled={bulk.enabled} state={bulk.state} actions={bulk.actions} />
        </>
      );
    };

    const host = dom.fakeDoc.createElement as (t: string) => any;
    const root = createRoot(host("div"));
    await act(async () => {
      root.render(wrap(<StandaloneModalsHarness />));
      await new Promise((r) => setTimeout(r, 30));
    });
    await act(async () => {
      root.unmount();
    });

    const errors = errorSpy.mock.calls.map((c) => c.map(String).join(" "));
    errorSpy.mockRestore();
    expect(errors).toEqual([]);
  });
});
