/** Runtime selector returning Capacitor or Web geolocation adapter. */
import { skIsNativeCapacitorPlatform } from "../../capabilities";
import type { SkGeoAdapter } from "../types";
import { skWebGeoAdapter } from "./web";

export { skWebGeoAdapter } from "./web";

let cachedCapacitorGeoAdapter: SkGeoAdapter | null = null;

export async function skGetGeoAdapter(): Promise<SkGeoAdapter> {
  if (!skIsNativeCapacitorPlatform()) {
    return skWebGeoAdapter;
  }
  if (!cachedCapacitorGeoAdapter) {
    const mod = await import("./capacitor");
    cachedCapacitorGeoAdapter = mod.skCapacitorGeoAdapter;
  }
  return cachedCapacitorGeoAdapter;
}

export function skResetGeoAdapterCache(): void {
  cachedCapacitorGeoAdapter = null;
}
