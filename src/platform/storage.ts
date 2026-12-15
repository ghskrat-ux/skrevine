import { skLocalStorageAdapter, type SkStorageAdapter } from "../sk/table";
import { isNativePlatform } from "./isNative";

interface CapacitorPreferencesPlugin {
  get: (opts: { key: string }) => Promise<{ value: string | null }>;
  set: (opts: { key: string; value: string }) => Promise<void>;
  remove: (opts: { key: string }) => Promise<void>;
}

function getCapacitorPreferences(): CapacitorPreferencesPlugin | null {
  if (typeof window === "undefined") return null;
  const plugins = (window as unknown as { Capacitor?: { Plugins?: { Preferences?: CapacitorPreferencesPlugin } } })
    .Capacitor?.Plugins;
  return plugins?.Preferences ?? null;
}

/**
 * محول تخزين موحد للمنصات (`SkStorageAdapter`):
 * يستخدم `@capacitor/preferences` تلقائياً عند التشغيل داخل Capacitor على Android/iOS،
 * ويعود إلى `localStorage` على الويب.
 */
export const platformStorageAdapter: SkStorageAdapter = {
  getItem: async (key: string) => {
    const prefs = isNativePlatform() ? getCapacitorPreferences() : null;
    if (prefs) {
      const res = await prefs.get({ key });
      return res.value ?? null;
    }
    return skLocalStorageAdapter.getItem(key);
  },
  setItem: async (key: string, value: string) => {
    const prefs = isNativePlatform() ? getCapacitorPreferences() : null;
    if (prefs) {
      await prefs.set({ key, value });
      return;
    }
    await skLocalStorageAdapter.setItem(key, value);
  },
  removeItem: async (key: string) => {
    const prefs = isNativePlatform() ? getCapacitorPreferences() : null;
    if (prefs) {
      await prefs.remove({ key });
      return;
    }
    await skLocalStorageAdapter.removeItem(key);
  },
};
