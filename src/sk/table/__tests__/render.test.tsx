/** React render and effect loop regression tests for App and SkDataTable views. */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import App from "../../../App";
import {
  SkBulkEditModal,
  SkDataTable,
  SkImportWizard,
  skUseBulkEdit,
  skUseImport,
} from "../index";
import { SkDataTableExample } from "../../../components/SkDataTableExample";
import { SkFiltersExample } from "../../../components/SkFiltersExample";
import { SkResponsiveTableExample } from "../../../components/SkResponsiveTableExample";
import { ListExample } from "../../../components/ListExample";
import { EditExample } from "../../../components/EditExample";
import { ShowExample } from "../../../components/ShowExample";
import { CreateExample } from "../../../components/CreateExample";
import { DeleteExample } from "../../../components/DeleteExample";
import { RelationsExample } from "../../../components/RelationsExample";
import { Refine } from "@refinedev/core";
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
  const session = new Map<string, string>();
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
      getItem: (k: string) => session.get(k) ?? null,
      setItem: (k: string, v: string) => session.set(k, v),
      removeItem: (k: string) => session.delete(k),
      clear: () => session.clear(),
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
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeAll(() => {
    dom = installDomShim();
    fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      let body: unknown = { ok: true, data: [], meta: { total: 0, next: null } };
      if (url.includes("/auth/me")) {
        body = {
          ok: true,
          data: {
            userId: "usr-admin",
            name: "Admin",
            role: "admin",
            permissions: ["*"],
            deny: [],
          },
        };
      } else if (url.includes("/resources/posts")) {
        body = {
          ok: true,
          data: {
            resource: "posts",
            primaryKey: "id",
            sensitiveFields: ["internalNotes"],
            limits: { maxPerPage: 200, defaultPerPage: 25, maxSort: 3, maxQChars: 100 },
            fields: {
              id: { name: "id", type: "int", read: true, write: false, filterable: ["eq"], sortable: true },
              title: { name: "title", type: "string", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
              status: { name: "status", type: "string", read: true, write: true, filterable: ["eq", "in"], sortable: true },
              views: { name: "views", type: "int", read: true, write: true, filterable: ["eq", "gt"], sortable: true },
            },
          },
        };
      } else if (url.includes("/categories")) {
        body = { ok: true, data: [{ id: 1, title: "عام", titleEn: "General" }], meta: { total: 1 } };
      } else if (/\/posts\/\d+/.test(url)) {
        body = {
          ok: true,
          data: {
            id: 1,
            title: "Post 1",
            content: "Body",
            status: "published",
            categoryId: 1,
            views: 100,
            featured: true,
            createdAt: "2026-12-01",
          },
        };
      } else if (url.includes("/posts")) {
        body = {
          ok: true,
          data: [
            {
              id: 1,
              title: "Post 1",
              content: "Body",
              status: "published",
              categoryId: 1,
              views: 100,
              featured: true,
              createdAt: "2026-12-01",
            },
          ],
          meta: { total: 1, next: null },
        };
      }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("mounts App, SkDataTable, SkDataTableExample, SkFiltersExample, SkResponsiveTableExample, and ListExample with zero update depth errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrap = (node: React.ReactNode) => (
      <Refine
        dataProvider={dataProvider}
        authProvider={authProvider}
        accessControlProvider={accessControlProvider}
        notificationProvider={notificationProvider}
        i18nProvider={i18nProvider}
        routerProvider={routerProvider}
        resources={[{ name: "posts" }, { name: "categories" }]}
        options={{ syncWithLocation: false, disableTelemetry: true }}
      >
        {node}
      </Refine>
    );

    const views: React.ReactNode[] = [
      <App key="app" />,
      wrap(
        <SkDataTable
          key="local"
          columns={[
            { key: "id", header: "ID" },
            { key: "title", header: "Title" },
          ]}
          data={[{ id: 1, title: "Hello" }]}
          persistKey="test_local_persist"
        />
      ),
      wrap(<SkDataTableExample key="dt" />),
      wrap(<SkFiltersExample key="fl" />),
      wrap(<SkResponsiveTableExample key="rt" />),
      wrap(<ListExample key="ls" onShowPost={() => {}} onEditPost={() => {}} onCreatePost={() => {}} />),
      wrap(<EditExample key="ed" selectedId={1} onChangeId={() => {}} />),
      wrap(<ShowExample key="sh" selectedId={1} onChangeId={() => {}} />),
      wrap(<CreateExample key="cr" onCreated={() => {}} />),
      wrap(<DeleteExample key="dl" />),
      wrap(<RelationsExample key="rl" />),
    ];

    dom.storage.set(
      "sk_lab_posts_datatable::usr-admin::posts",
      JSON.stringify({
        columnOrder: ["id", "title", "status", "views"],
        visibleColumns: ["id", "title", "status"],
        density: "compact",
        pageSize: 10,
        filters: { title: { value: "Post", operator: "contains" } },
      })
    );

    for (const view of views) {
      const host = dom.fakeDoc.createElement as (t: string) => any;
      const container = host("div");
      const root = createRoot(container);
      await act(async () => {
        root.render(view);
        await new Promise((r) => setTimeout(r, 40));
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 40));
      });
      await act(async () => {
        root.unmount();
      });
    }

    const host = dom.fakeDoc.createElement as (t: string) => any;
    const container = host("div");
    const root = createRoot(container);
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        root.render(
          wrap(
            <SkDataTable
              columns={[
                { key: "id", header: "ID" },
                { key: "title", header: "Title" },
              ]}
              data={[{ id: 1, title: "Inline" }]}
              persistKey="inline_props_test"
              access={{ userId: "u1", permissions: ["*"] }}
              features={{
                sorting: true,
                filters: true,
                pagination: true,
                selection: "multiple",
                export: ["csv"],
                import: true,
                bulkEdit: true,
              }}
              onResolvedFeatures={() => {}}
            />
          )
        );
        await new Promise((r) => setTimeout(r, 20));
      });
    }

    const StandaloneModalsHarness: React.FC = () => {
      const imp = skUseImport({
        enabled: true,
        columns: [
          { key: "id", header: "ID" },
          { key: "title", header: "Title" },
        ],
        localRows: [{ id: 1, title: "Hello" }],
      });
      const bulk = skUseBulkEdit({
        enabled: true,
        columns: [
          { key: "id", header: "ID" },
          { key: "title", header: "Title" },
        ],
        selectedKeys: ["1"],
      });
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
