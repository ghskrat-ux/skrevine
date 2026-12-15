/** Storage adapter interface implementation over localStorage. */
import type { SkPersistedTableState, SkStorageAdapter } from "../../core/types";

export const skLocalStorageAdapter: SkStorageAdapter = {
  getItem: (key: string) => {
    if (typeof window === "undefined" || !window.localStorage) return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore quota errors
    }
  },
  removeItem: (key: string) => {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export async function skReadPersistedState(
  adapter: SkStorageAdapter,
  key: string
): Promise<SkPersistedTableState | null> {
  try {
    const raw = await adapter.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as SkPersistedTableState;
  } catch {
    return null;
  }
}

export async function skWritePersistedState(
  adapter: SkStorageAdapter,
  key: string,
  state: SkPersistedTableState
): Promise<void> {
  try {
    await adapter.setItem(key, JSON.stringify(state));
  } catch {
    // ignore
  }
}
