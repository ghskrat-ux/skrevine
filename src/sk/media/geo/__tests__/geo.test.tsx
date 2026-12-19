// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { Refine } from "@refinedev/core";
import { skGetMediaFieldComponent, skHasMediaField } from "../../registry";
import {
  SkLocationField,
  skCreateGeoError,
  skSafeMapUrl,
  skUseGeolocation,
  skWebGeoAdapter,
  type SkGeoAdapter,
} from "../index";

function wrapWithRefine(ui: React.ReactElement) {
  return <Refine options={{ disableTelemetry: true, syncWithLocation: false }}>{ui}</Refine>;
}

describe("src/sk/media/geo", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("registers location field in media registry and validates safe map URLs", () => {
    expect(skHasMediaField("location")).toBe(true);
    expect(skGetMediaFieldComponent("location")).toBeDefined();
    expect(skSafeMapUrl({ lat: 24.7136, lng: 46.6753 })).toContain("openstreetmap.org");
    expect(skSafeMapUrl({ lat: 999, lng: 0 })).toBe("");
  });

  it("does not request permission on mount and locates only on demand", async () => {
    const getCurrentPosition = vi.fn().mockResolvedValue({
      lat: 24.7136,
      lng: 46.6753,
      accuracy: 15,
      timestamp: 1766170000000,
    });
    const adapter: SkGeoAdapter = {
      kind: "web",
      getCurrentPosition,
      watchPosition: vi.fn(),
      clearWatch: vi.fn(),
    };

    const { result } = renderHook(() => skUseGeolocation({ adapter }));
    expect(getCurrentPosition).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.actions.locate();
    });

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition).toHaveBeenCalledWith(
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000, watch: false },
      true
    );
    expect(result.current.state.location?.lat).toBe(24.7136);
    expect(result.current.state.error).toBeNull();
  });

  it("reports INSECURE_CONTEXT error on HTTP non-localhost origins", async () => {
    const origSecure = Object.getOwnPropertyDescriptor(window, "isSecureContext");
    const origLocation = window.location;
    Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
    Object.defineProperty(window, "location", {
      value: { ...origLocation, hostname: "example.com" },
      configurable: true,
    });

    try {
      await expect(skWebGeoAdapter.getCurrentPosition(undefined, false)).rejects.toMatchObject({
        code: "INSECURE_CONTEXT",
      });
    } finally {
      if (origSecure) Object.defineProperty(window, "isSecureContext", origSecure);
      Object.defineProperty(window, "location", { value: origLocation, configurable: true });
    }
  });

  it("maps PERMISSION_DENIED and TIMEOUT errors cleanly", async () => {
    const origGeo = navigator.geolocation;
    const origSecure = Object.getOwnPropertyDescriptor(window, "isSecureContext");
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });

    try {
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) =>
            err({ code: 1, message: "User denied Geolocation", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
          watchPosition: vi.fn(),
          clearWatch: vi.fn(),
        },
      });
      await expect(skWebGeoAdapter.getCurrentPosition(undefined, false)).rejects.toMatchObject({
        code: "PERMISSION_DENIED",
      });

      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) =>
            err({ code: 3, message: "Timeout expired", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
          watchPosition: vi.fn(),
          clearWatch: vi.fn(),
        },
      });
      await expect(skWebGeoAdapter.getCurrentPosition(undefined, false)).rejects.toMatchObject({
        code: "TIMEOUT",
      });
    } finally {
      if (origSecure) Object.defineProperty(window, "isSecureContext", origSecure);
      Object.defineProperty(navigator, "geolocation", { value: origGeo, configurable: true });
    }
  });

  it("opens manual fallback on permission error and avoids update loops", async () => {
    const onChange = vi.fn();
    const adapter: SkGeoAdapter = {
      kind: "web",
      getCurrentPosition: vi.fn().mockRejectedValue(skCreateGeoError("PERMISSION_DENIED", false)),
      watchPosition: vi.fn(),
      clearWatch: vi.fn(),
    };

    render(wrapWithRefine(<SkLocationField name="loc" value={null} onChange={onChange} adapter={adapter} isAr={false} />));

    fireEvent.click(screen.getByRole("button", { name: "Get Location" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("denied");
    });

    const latInput = screen.getByPlaceholderText("24.7136");
    const lngInput = screen.getByPlaceholderText("46.6753");
    fireEvent.change(latInput, { target: { value: "24.71" } });
    fireEvent.change(lngInput, { target: { value: "46.67" } });
    fireEvent.click(screen.getByRole("button", { name: "Save coordinates" }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ lat: 24.71, lng: 46.67, accuracy: 0 })
    );
  });
});
