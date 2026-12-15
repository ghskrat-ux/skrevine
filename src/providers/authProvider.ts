/** AuthProvider holding session tokens strictly in auth layer and syncing skUseAccess in memory. */
import type { AuthProvider } from "@refinedev/core";
import { API_URL } from "../platform";
import { skClearAccess, skClearResourceDefinitionCache, skFetchAccess } from "../sk/table";
import type { DemoRole, UserIdentity } from "../types";

const AUTH_IDENTITY_KEY = "refine_demo_identity";

let inMemoryToken: string | null = "demo-token-admin";
let inMemoryRefreshToken: string | null = null;
let inMemoryUser: UserIdentity | null = {
  id: "usr-admin",
  name: "سارة المنصور",
  email: "admin@refine-demo.local",
  role: "admin",
};

function readStoredIdentity(): UserIdentity | null {
  try {
    if (typeof window === "undefined") return inMemoryUser;
    const raw = window.sessionStorage.getItem(AUTH_IDENTITY_KEY);
    return raw ? (JSON.parse(raw) as UserIdentity) : inMemoryUser;
  } catch {
    return inMemoryUser;
  }
}

export function getStoredUser(): UserIdentity | null {
  return inMemoryUser ?? readStoredIdentity();
}

export function getAuthHeaders(): Record<string, string> {
  if (!inMemoryToken) {
    return { Authorization: "Bearer guest" };
  }
  return { Authorization: `Bearer ${inMemoryToken}` };
}

export async function refreshAuthSession(): Promise<boolean> {
  if (!inMemoryRefreshToken) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: inMemoryRefreshToken }),
    });
    if (!res.ok) return false;
    const json = await res.json();
    const data = json?.ok ? json.data : json;
    if (!data?.token) return false;
    inMemoryToken = data.token;
    inMemoryRefreshToken = data.refreshToken ?? inMemoryRefreshToken;
    return true;
  } catch {
    return false;
  }
}

export const authProvider: AuthProvider = {
  login: async ({ email, name, role }) => {
    const normalizedRole: DemoRole =
      role === "editor" ? "editor" : role === "readonly" || role === "viewer" ? "readonly" : "admin";

    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, role: normalizedRole }),
    });
    const json = await res.json();
    const payload = json?.ok ? json.data : json;
    if (!res.ok || json?.ok === false) {
      return {
        success: false,
        error: new Error(json?.error?.message || payload?.message || "Login failed"),
      };
    }

    inMemoryToken = payload.token;
    inMemoryRefreshToken = payload.refreshToken ?? null;
    inMemoryUser = payload.user;
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(AUTH_IDENTITY_KEY, JSON.stringify(payload.user));
    }

    skClearResourceDefinitionCache();
    await skFetchAccess({ apiUrl: API_URL, getHeaders: getAuthHeaders, force: true });

    return {
      success: true,
      successNotification: {
        message: "تم تسجيل الدخول بنجاح",
        description: `${payload.user.name} (${payload.user.role})`,
      },
    };
  },

  logout: async () => {
    inMemoryToken = null;
    inMemoryRefreshToken = null;
    inMemoryUser = null;
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(AUTH_IDENTITY_KEY);
    }
    skClearAccess();
    skClearResourceDefinitionCache();
    return {
      success: true,
      successNotification: {
        message: "تم تسجيل الخروج",
      },
    };
  },

  check: async () => {
    const user = getStoredUser();
    if (user && inMemoryToken) {
      return { authenticated: true };
    }
    return {
      authenticated: false,
      logout: true,
    };
  },

  getIdentity: async () => getStoredUser(),

  getPermissions: async () => {
    const user = getStoredUser();
    return user?.role ?? "guest";
  },

  onError: async (error) => ({ error }),
};
