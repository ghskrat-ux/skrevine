// @vitest-environment jsdom
/** Vitest + Testing Library tests for skUseFontScale and SkFontScaleControl. */
import React from "react";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { Refine } from "@refinedev/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SK_FONT_SCALE_OPTIONS,
  SK_FONT_SCALE_STORAGE_KEY,
  SkFontScaleControl,
  skParseFontScale,
  skReadStoredFontScale,
  skUseFontScale,
} from "../../ui";
import { dataProvider } from "../../../providers/dataProvider";
import { authProvider } from "../../../providers/authProvider";
import { accessControlProvider } from "../../../providers/accessControlProvider";
import { notificationProvider } from "../../../providers/notificationProvider";
import { i18nProvider } from "../../../providers/i18nProvider";
import { routerProvider } from "../../../providers/routerProvider";

function renderWithRefine(ui: React.ReactElement) {
  return render(
    <Refine
      dataProvider={dataProvider}
      authProvider={authProvider}
      accessControlProvider={accessControlProvider}
      notificationProvider={notificationProvider}
      i18nProvider={i18nProvider}
      routerProvider={routerProvider}
      options={{ syncWithLocation: false, disableTelemetry: true }}
    >
      {ui}
    </Refine>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.style.removeProperty("--sk-font-scale");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.style.removeProperty("--sk-font-scale");
});

describe("skUseFontScale", () => {
  it("defaults to 1 (normal) when localStorage is empty", () => {
    expect(SK_FONT_SCALE_OPTIONS.map((o) => o.value)).toEqual([0.9, 1, 1.15, 1.3]);
    expect(skReadStoredFontScale()).toBe(1);

    const { result } = renderHook(() => skUseFontScale());
    expect(result.current.state.scale).toBe(1);
    expect(result.current.state.scaleKey).toBe("normal");
  });

  it("persists selection to localStorage and updates --sk-font-scale on documentElement", () => {
    const { result } = renderHook(() => skUseFontScale());

    act(() => {
      result.current.actions.setScale(1.15);
    });
    expect(result.current.state.scale).toBe(1.15);
    expect(result.current.state.scaleKey).toBe("large");
    expect(window.localStorage.getItem(SK_FONT_SCALE_STORAGE_KEY)).toBe("1.15");
    expect(document.documentElement.style.getPropertyValue("--sk-font-scale")).toBe("1.15");

    act(() => {
      result.current.actions.setScaleByKey("xlarge");
    });
    expect(result.current.state.scale).toBe(1.3);
    expect(result.current.state.scaleKey).toBe("xlarge");
    expect(window.localStorage.getItem(SK_FONT_SCALE_STORAGE_KEY)).toBe("1.3");
    expect(document.documentElement.style.getPropertyValue("--sk-font-scale")).toBe("1.3");

    act(() => {
      result.current.actions.resetScale();
    });
    expect(result.current.state.scale).toBe(1);
    expect(result.current.state.scaleKey).toBe("normal");
    expect(window.localStorage.getItem(SK_FONT_SCALE_STORAGE_KEY)).toBe("1");
    expect(document.documentElement.style.getPropertyValue("--sk-font-scale")).toBe("1");
  });

  it("falls back to 1 when localStorage contains invalid values", () => {
    for (const bad of ["invalid", "99", "0", "-1", "1.2", ""]) {
      window.localStorage.setItem(SK_FONT_SCALE_STORAGE_KEY, bad);
      expect(skParseFontScale(bad)).toBe(1);
      expect(skReadStoredFontScale()).toBe(1);
    }
    const { result } = renderHook(() => skUseFontScale());
    expect(result.current.state.scale).toBe(1);
  });

  it("reads persisted scale from localStorage on initial mount", () => {
    window.localStorage.setItem(SK_FONT_SCALE_STORAGE_KEY, "0.9");
    const { result } = renderHook(() => skUseFontScale());
    expect(result.current.state.scale).toBe(0.9);
    expect(result.current.state.scaleKey).toBe("small");
  });
});

describe("SkFontScaleControl", () => {
  it("renders accessible labels, switches scale on selection without update loops, and respects Escape", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await i18nProvider.changeLocale("ar");
    renderWithRefine(<SkFontScaleControl />);

    const arTrigger = screen.getByRole("button", { name: /حجم الخط/ });
    expect(arTrigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(arTrigger.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(arTrigger);
    expect(arTrigger.getAttribute("aria-expanded")).toBe("true");

    const arRadios = screen.getAllByRole("menuitemradio");
    expect(arRadios).toHaveLength(4);
    expect(arRadios[1].getAttribute("aria-checked")).toBe("true");

    fireEvent.click(arRadios[3]);
    expect(window.localStorage.getItem(SK_FONT_SCALE_STORAGE_KEY)).toBe("1.3");
    expect(document.documentElement.style.getPropertyValue("--sk-font-scale")).toBe("1.3");
    expect(screen.queryByRole("menu")).toBeNull();

    cleanup();
    await i18nProvider.changeLocale("en");
    renderWithRefine(<SkFontScaleControl />);

    const enTrigger = screen.getByRole("button", { name: /Font Size: Extra Large \(130%\)/ });
    fireEvent.click(enTrigger);
    expect(screen.getByRole("menu", { name: "Font Size" })).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();

    await i18nProvider.changeLocale("ar");
    const errors = errSpy.mock.calls.map((c) => c.map(String).join(" "));
    errSpy.mockRestore();
    expect(errors).toEqual([]);
  });
});
