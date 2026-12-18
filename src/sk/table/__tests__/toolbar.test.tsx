// @vitest-environment jsdom
/** Vitest + Testing Library tests for progressive disclosure toolbar, permissions, and keyboard a11y. */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Refine } from "@refinedev/core";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  SkCreateModal,
  SkDataTable,
  SkOverflowMenu,
  SkRowEditModal,
  SkRowShowModal,
  SkSearchInput,
  SkToolbar,
  skComputeToolbarActions,
  skResolveFeatures,
  type SkEffectiveAccess,
  type SkResourceDefinition,
  type SkToolbarActionItem,
} from "../index";
import { dataProvider } from "../../../providers/dataProvider";
import { authProvider } from "../../../providers/authProvider";
import { accessControlProvider } from "../../../providers/accessControlProvider";
import { notificationProvider } from "../../../providers/notificationProvider";
import { i18nProvider } from "../../../providers/i18nProvider";
import { routerProvider } from "../../../providers/routerProvider";

const SAMPLE_ACTIONS: SkToolbarActionItem[] = [
  { id: "create", label: "Create", priority: "primary", estimatedWidth: 110, onSelect: () => {} },
  { id: "search", label: "Search", priority: "primary", estimatedWidth: 200, onSelect: () => {} },
  { id: "data", label: "Data", priority: "secondary", estimatedWidth: 110, items: [{ id: "import", label: "Import", priority: "secondary" }] },
  { id: "view", label: "View", priority: "secondary", activeCount: 2, estimatedWidth: 110, items: [{ id: "columns", label: "Columns", priority: "secondary", activeCount: 2 }] },
  { id: "audit", label: "Audit Log", priority: "overflow", active: true, estimatedWidth: 120, onSelect: () => {} },
];

beforeAll(() => {
  class MockResizeObserver {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", MockResizeObserver);
});

afterEach(() => {
  cleanup();
});

describe("skComputeToolbarActions — priority & responsive overflow", () => {
  it("keeps primary + secondary visible at 1280px and 1920px while keeping overflow priority in More", () => {
    for (const width of [1280, 1920]) {
      const res = skComputeToolbarActions({
        actions: SAMPLE_ACTIONS,
        containerWidth: width,
      });
      expect(res.tier).toBe("wide");
      expect(res.visibleActions.map((a) => a.id)).toEqual(["create", "search", "data", "view"]);
      expect(res.overflowActions.map((a) => a.id)).toEqual(["audit"]);
      expect(res.overflowBadgeCount).toBe(1);
    }
  });

  it("moves secondary actions to overflow when container budget shrinks at 768px and all secondary at 320px", () => {
    const tightMedium = skComputeToolbarActions({
      actions: SAMPLE_ACTIONS,
      containerWidth: 460,
    });
    expect(tightMedium.visibleActions.map((a) => a.id)).toEqual(["create", "search"]);
    expect(tightMedium.overflowActions.map((a) => a.id)).toEqual(["data", "view", "audit"]);

    const medium768 = skComputeToolbarActions({
      actions: SAMPLE_ACTIONS,
      containerWidth: 768,
    });
    expect(medium768.tier).toBe("medium");
    expect(medium768.visibleActions.map((a) => a.id)).toEqual(["create", "search", "data", "view"]);
    expect(medium768.overflowActions.map((a) => a.id)).toEqual(["audit"]);

    const narrow320 = skComputeToolbarActions({
      actions: SAMPLE_ACTIONS,
      containerWidth: 320,
    });
    expect(narrow320.tier).toBe("narrow");
    expect(narrow320.visibleActions.map((a) => a.id)).toEqual(["create", "search"]);
    expect(narrow320.overflowActions.map((a) => a.id)).toEqual(["data", "view", "audit"]);
    expect(narrow320.overflowBadgeCount).toBe(3);
  });

  it("honors overflow: 'always' | 'never', maxVisible, and actionPriorities overrides", () => {
    const alwaysRes = skComputeToolbarActions({
      actions: SAMPLE_ACTIONS,
      containerWidth: 1400,
      overflowMode: "always",
    });
    expect(alwaysRes.visibleActions.map((a) => a.id)).toEqual(["create", "search"]);
    expect(alwaysRes.overflowActions.map((a) => a.id)).toEqual(["data", "view", "audit"]);

    const neverRes = skComputeToolbarActions({
      actions: SAMPLE_ACTIONS,
      containerWidth: 320,
      overflowMode: "never",
    });
    expect(neverRes.visibleActions.length).toBe(5);
    expect(neverRes.overflowActions.length).toBe(0);

    const cappedAndOverridden = skComputeToolbarActions({
      actions: SAMPLE_ACTIONS,
      containerWidth: 1400,
      maxVisible: 3,
      actionPriorities: { audit: "primary", data: "overflow" },
    });
    expect(cappedAndOverridden.visibleActions.map((a) => a.id)).toEqual(["create", "search", "audit"]);
    expect(cappedAndOverridden.overflowActions.map((a) => a.id)).toEqual(["view", "data"]);
  });
});

describe("Permissions filtering before overflow", () => {
  it("excludes unauthorized actions from both visible toolbar and overflow menu for readonly users", () => {
    const def: SkResourceDefinition = {
      resource: "posts",
      fields: {
        id: { name: "id", type: "int", read: true, write: false },
        title: { name: "title", type: "string", read: true, write: true, searchable: true },
      },
    };
    const readonlyAccess: SkEffectiveAccess = {
      userId: "ro-1",
      permissions: ["posts.list", "posts.show"],
      deny: ["posts.create", "posts.edit", "posts.delete", "posts.export"],
    };

    const resolved = skResolveFeatures({
      requestedFeatures: {
        search: true,
        create: true,
        import: true,
        export: ["csv", "xlsx"],
        columnPicker: true,
      },
      resource: "posts",
      access: readonlyAccess,
      resourceDefinition: def,
      columns: [
        { key: "id", header: "ID" },
        { key: "title", header: "Title" },
      ],
      isLocalMode: false,
    });

    const computed = skComputeToolbarActions({
      containerWidth: 320,
      actions: [
        { id: "create", label: "Create", priority: "primary", visible: resolved.features.create.enabled },
        { id: "search", label: "Search", priority: "primary", visible: resolved.features.search.enabled },
        {
          id: "data",
          label: "Data",
          priority: "secondary",
          items: [
            { id: "import", label: "Import", priority: "secondary", visible: resolved.features.import.enabled },
            { id: "export-csv", label: "Export CSV", priority: "secondary", visible: resolved.features.export.enabled },
          ],
        },
        { id: "columns", label: "Columns", priority: "secondary", visible: resolved.features.columns.enabled },
      ],
    });

    expect(computed.visibleActions.map((a) => a.id)).toEqual(["search"]);
    expect(computed.overflowActions.map((a) => a.id)).toEqual(["columns"]);
  });
});

describe("SkOverflowMenu — WAI-ARIA Menu Button & keyboard navigation", () => {
  it("supports Enter/ArrowDown/ArrowUp/Home/End/Escape focus restoration and disabled tooltips", async () => {
    const onFirst = vi.fn();
    const onSecondDisabled = vi.fn();
    const onThird = vi.fn();

    render(
      <SkOverflowMenu
        isAr={false}
        badgeCount={2}
        actions={[
          { id: "a1", label: "First Action", priority: "overflow", onSelect: onFirst },
          {
            id: "a2",
            label: "Export CSV",
            priority: "overflow",
            disabled: true,
            disabledReason: "No rows available",
            onSelect: onSecondDisabled,
          },
          { id: "a3", label: "Third Action", priority: "overflow", onSelect: onThird },
        ]}
      />
    );

    const trigger = screen.getByRole("button", { name: "More actions" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("sk-overflow-badge").textContent).toBe("2");

    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });

    const menu = await screen.findByRole("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(3);
    expect(document.activeElement).toBe(items[0]);

    fireEvent.keyDown(menu, { key: "ArrowDown" });
    await waitFor(() => expect(document.activeElement).toBe(items[1]));
    expect(items[1].getAttribute("aria-disabled")).toBe("true");
    expect(items[1].getAttribute("title")).toBe("No rows available");

    fireEvent.keyDown(menu, { key: "Enter" });
    expect(onSecondDisabled).not.toHaveBeenCalled();

    fireEvent.keyDown(menu, { key: "End" });
    await waitFor(() => expect(document.activeElement).toBe(items[2]));

    fireEvent.keyDown(menu, { key: "ArrowDown" });
    await waitFor(() => expect(document.activeElement).toBe(items[0]));

    fireEvent.keyDown(menu, { key: "ArrowUp" });
    await waitFor(() => expect(document.activeElement).toBe(items[2]));

    fireEvent.keyDown(menu, { key: "Home" });
    await waitFor(() => expect(document.activeElement).toBe(items[0]));

    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("menu")).toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
    });

    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    const menuReopened = await screen.findByRole("menu");
    const itemsReopened = screen.getAllByRole("menuitem");
    await waitFor(() => expect(document.activeElement).toBe(itemsReopened[2]));

    fireEvent.keyDown(menuReopened, { key: "Enter" });
    expect(onThird).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.keyDown(trigger, { key: "Enter" });
    const menuTab = await screen.findByRole("menu");
    fireEvent.keyDown(menuTab, { key: "Tab" });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("Render loop stability across widths", () => {
  it("renders SkToolbar and SkDataTable across 320/768/1280 widths without update depth errors", () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { rerender } = render(
      <Refine
        dataProvider={dataProvider}
        authProvider={authProvider}
        accessControlProvider={accessControlProvider}
        notificationProvider={notificationProvider}
        i18nProvider={i18nProvider}
        routerProvider={routerProvider}
        options={{ syncWithLocation: false, disableTelemetry: true }}
      >
        <SkToolbar actions={SAMPLE_ACTIONS} containerWidth={1280} isAr={false} />
        <SkDataTable
          columns={[
            { key: "id", header: "ID" },
            { key: "title", header: "Title" },
          ]}
          data={[{ id: 1, title: "Row 1" }]}
          toolbar={{ overflow: "auto", maxVisible: 4 }}
          features={{
            sorting: true,
            filters: true,
            search: true,
            columnPicker: true,
            density: true,
            savedViews: true,
            export: ["csv", "xlsx"],
            create: true,
            import: true,
            rowActions: true,
          }}
          isAr={false}
        />
      </Refine>
    );

    rerender(
      <Refine
        dataProvider={dataProvider}
        authProvider={authProvider}
        accessControlProvider={accessControlProvider}
        notificationProvider={notificationProvider}
        i18nProvider={i18nProvider}
        routerProvider={routerProvider}
        options={{ syncWithLocation: false, disableTelemetry: true }}
      >
        <SkToolbar actions={SAMPLE_ACTIONS} containerWidth={320} isAr={false} />
      </Refine>
    );

    const errors = errSpy.mock.calls.map((c) => c.map(String).join(" "));
    errSpy.mockRestore();
    expect(errors).toEqual([]);
  });
});

describe("Fullscreen edit form & small-screen fullscreen interactive overlays", () => {
  it("renders SkRowEditModal in fullscreen across all viewports and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <SkRowEditModal
        enabled={true}
        record={{ id: 42, title: "Editable Title" }}
        columns={[
          { key: "id", header: "ID" },
          { key: "title", header: "Title" },
        ]}
        isSubmitting={false}
        fieldErrors={{}}
        formError={null}
        retryAfterSeconds={0}
        onSubmit={vi.fn()}
        onClose={onClose}
        isAr={false}
      />
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("sk-modal-backdrop--fullscreen");
    expect((dialog.firstElementChild as HTMLElement).className).toContain(
      "sk-modal-panel--fullscreen"
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("applies global sk-modal-backdrop/panel classes on SkCreateModal and SkRowShowModal and opens compact SkSearchInput fullscreen", () => {
    const onSearchCloseClear = vi.fn();
    const { rerender } = render(
      <SkCreateModal
        enabled={true}
        isOpen={true}
        columns={[{ key: "title", header: "Title" }]}
        isSubmitting={false}
        fieldErrors={{}}
        formError={null}
        retryAfterSeconds={0}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
        isAr={false}
      />
    );
    expect(screen.getByRole("dialog").className).toContain("sk-modal-backdrop");
    expect((screen.getByRole("dialog").firstElementChild as HTMLElement).className).toContain(
      "sk-modal-panel"
    );

    rerender(
      <Refine
        dataProvider={dataProvider}
        authProvider={authProvider}
        accessControlProvider={accessControlProvider}
        notificationProvider={notificationProvider}
        i18nProvider={i18nProvider}
        routerProvider={routerProvider}
        options={{ syncWithLocation: false, disableTelemetry: true }}
      >
        <SkRowShowModal
          row={{ id: 7, title: "Hello" }}
          rowId={7}
          columns={[{ key: "title", header: "Title" }]}
          onClose={vi.fn()}
          isAr={false}
        />
      </Refine>
    );
    expect(screen.getByRole("dialog").className).toContain("sk-modal-backdrop");

    rerender(
      <SkSearchInput
        enabled={true}
        value=""
        onChange={vi.fn()}
        onClear={onSearchCloseClear}
        compact={true}
        isAr={false}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    const searchDialog = screen.getByRole("dialog", { name: "Global table search" });
    expect(searchDialog.className).toContain("sk-modal-backdrop--fullscreen");
  });
});

