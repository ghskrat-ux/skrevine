/** AuthProvider backed by Firebase Authentication with on-demand ID tokens and DB-persisted roles. */
import type { AuthProvider } from "@refinedev/core";
import { API_URL } from "../platform";
import { auth, getFreshIdToken, logOut, signInWithGoogle } from "../lib/firebase";
import { skClearAccess, skClearResourceDefinitionCache, skFetchAccess } from "../sk/table";
import type { DemoRole, UserIdentity } from "../types";

let inMemoryToken: string | null = null;
let inMemoryUser: UserIdentity | null = null;

export function setAuthSnapshot(token: string | null, user: UserIdentity | null) {
  inMemoryToken = token;
  inMemoryUser = user;
}

export function getStoredUser(): UserIdentity | null {
  return inMemoryUser;
}

export function getAuthHeaders(): Record<string, string> {
  if (!inMemoryToken) return {};
  return { Authorization: `Bearer ${inMemoryToken}` };
}

export async function refreshAuthSession(): Promise<boolean> {
  try {
    const user = auth.currentUser;
    if (!user) return false;
    const freshToken = await user.getIdToken(true);
    inMemoryToken = freshToken;
    return true;
  } catch {
    return false;
  }
}

export const authProvider: AuthProvider = {
  login: async ({ role, usePopup }) => {
    try {
      if (usePopup || !auth.currentUser) {
        const cred = await signInWithGoogle();
        inMemoryToken = await cred.user.getIdToken();
      } else {
        inMemoryToken = await getFreshIdToken();
      }

      if (!inMemoryToken) {
        return { success: false, error: new Error("Authentication required") };
      }

      if (role) {
        const normalizedRole: DemoRole =
          role === "editor" ? "editor" : role === "readonly" || role === "viewer" ? "readonly" : "admin";
        const res = await fetch(`${API_URL}/auth/role`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({ role: normalizedRole }),
        });
        const json = await res.json();
        const payload = json?.ok ? json.data : json;
        if (!res.ok || json?.ok === false) {
          return {
            success: false,
            error: new Error(json?.error?.message || "Failed to update role"),
          };
        }
        inMemoryUser = {
          id: payload.userId,
          name: payload.name,
          email: payload.email,
          role: payload.role,
        };
      } else {
        const res = await fetch(`${API_URL}/auth/me`, { headers: getAuthHeaders() });
        const json = await res.json();
        if (res.ok && json?.ok) {
          const payload = json.data;
          inMemoryUser = {
            id: payload.userId,
            name: payload.name,
            email: payload.email,
            role: payload.role,
          };
        }
      }

      skClearResourceDefinitionCache();
      await skFetchAccess({ apiUrl: API_URL, getHeaders: getAuthHeaders, force: true });

      return {
        success: true,
        successNotification: {
          message: "تم تسجيل الدخول بنجاح",
          description: inMemoryUser ? `${inMemoryUser.name} (${inMemoryUser.role})` : undefined,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error : new Error("Sign-in failed"),
      };
    }
  },

  logout: async () => {
    try {
      await logOut();
    } catch {
      // Ignore sign-out errors during cleanup
    }
    inMemoryToken = null;
    inMemoryUser = null;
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
    if (inMemoryUser && inMemoryToken) {
      return { authenticated: true };
    }
    return { authenticated: false, logout: true };
  },

  getIdentity: async () => inMemoryUser,

  getPermissions: async () => inMemoryUser?.role ?? "guest",

  onError: async (error) => ({ error }),
};
