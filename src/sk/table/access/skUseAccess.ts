/** In-memory EffectiveAccess store and skUseAccess hook backed by GET /auth/me. */
import { useCallback, useEffect, useState } from "react";
import type { SkEffectiveAccess } from "../core/types";

let cachedAccess: SkEffectiveAccess | null = null;
let lastTokenKey: string | null = null;
let inFlightPromise: Promise<SkEffectiveAccess | null> | null = null;
const accessListeners = new Set<(next: SkEffectiveAccess | null) => void>();

function notifyAccessListeners(): void {
  accessListeners.forEach((fn) => fn(cachedAccess));
}

export function skGetCachedAccess(): SkEffectiveAccess | null {
  return cachedAccess;
}

export function skSetCachedAccess(next: SkEffectiveAccess | null): void {
  cachedAccess = next;
  notifyAccessListeners();
}

export function skClearAccess(): void {
  cachedAccess = null;
  lastTokenKey = null;
  inFlightPromise = null;
  notifyAccessListeners();
}

export async function skFetchAccess({
  apiUrl = "/api",
  getHeaders,
  force = false,
}: {
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  force?: boolean;
} = {}): Promise<SkEffectiveAccess | null> {
  const headers = getHeaders?.() ?? {};
  const tokenSig = headers.Authorization ?? "";

  if (!force && cachedAccess && lastTokenKey === tokenSig) {
    return cachedAccess;
  }

  if (inFlightPromise && !force) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      const res = await fetch(`${apiUrl}/auth/me`, {
        headers: {
          Accept: "application/json",
          ...headers,
        },
      });
      if (!res.ok) {
        if (res.status === 401) {
          cachedAccess = null;
          lastTokenKey = tokenSig;
          notifyAccessListeners();
        }
        return null;
      }
      const json = await res.json();
      const access = (json?.ok ? json.data : json) as SkEffectiveAccess;
      cachedAccess = access ?? null;
      lastTokenKey = tokenSig;
      notifyAccessListeners();
      return cachedAccess;
    } catch {
      return null;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

export interface SkUseAccessOptions {
  enabled?: boolean;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  overrideAccess?: SkEffectiveAccess | null;
  tokenKey?: string;
}

export function skUseAccess({
  enabled = true,
  apiUrl = "/api",
  getHeaders,
  overrideAccess,
  tokenKey,
}: SkUseAccessOptions = {}) {
  const [access, setAccess] = useState<SkEffectiveAccess | null>(() =>
    overrideAccess !== undefined ? overrideAccess : cachedAccess
  );
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (overrideAccess !== undefined) {
      setAccess(overrideAccess);
      return;
    }
    const listener = (next: SkEffectiveAccess | null) => setAccess(next);
    accessListeners.add(listener);
    return () => {
      accessListeners.delete(listener);
    };
  }, [overrideAccess]);

  const refetch = useCallback(async () => {
    if (!enabled || overrideAccess !== undefined) return overrideAccess ?? null;
    setLoading(true);
    try {
      return await skFetchAccess({ apiUrl, getHeaders, force: true });
    } finally {
      setLoading(false);
    }
  }, [apiUrl, enabled, getHeaders, overrideAccess]);

  useEffect(() => {
    if (!enabled || overrideAccess !== undefined) return;
    const hdr = getHeaders?.() ?? {};
    const sig = tokenKey ?? hdr.Authorization ?? "";
    if (!cachedAccess || lastTokenKey !== sig) {
      setLoading(true);
      void skFetchAccess({ apiUrl, getHeaders, force: lastTokenKey !== sig }).finally(() =>
        setLoading(false)
      );
    }
  }, [apiUrl, enabled, getHeaders, overrideAccess, tokenKey]);

  return {
    access: overrideAccess !== undefined ? overrideAccess : access,
    loading,
    refetch,
    clear: skClearAccess,
  };
}
