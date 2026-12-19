/** Runtime selector returning Capacitor adapter on native platforms or Web adapter otherwise. */
import { skIsNativeCapacitorPlatform } from "../capabilities";
import type { SkMediaAdapter } from "./types";
import { skWebMediaAdapter } from "./web";

export * from "./types";
export { skWebMediaAdapter } from "./web";

let cachedCapacitorAdapter: SkMediaAdapter | null = null;

export async function skGetMediaAdapter(): Promise<SkMediaAdapter> {
  if (!skIsNativeCapacitorPlatform()) {
    return skWebMediaAdapter;
  }
  if (!cachedCapacitorAdapter) {
    const mod = await import("./capacitor");
    cachedCapacitorAdapter = mod.skCapacitorMediaAdapter;
  }
  return cachedCapacitorAdapter;
}

export function skResetMediaAdapterCache(): void {
  cachedCapacitorAdapter = null;
}
