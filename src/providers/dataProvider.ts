/** Refine DataProvider powered by skCreateDataProvider with HTTP trace reporting. */
import { API_URL } from "../platform";
import { skCreateDataProvider, skFetchAccess } from "../sk/table";
import { getAuthHeaders, refreshAuthSession } from "./authProvider";

export interface HttpTrace {
  id: string;
  method: string;
  url: string;
  status?: number;
  timestamp: string;
}

type TraceListener = (trace: HttpTrace) => void;
const listeners = new Set<TraceListener>();
const recentTraces: HttpTrace[] = [];

export function subscribeHttpTraces(listener: TraceListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getRecentHttpTraces() {
  return [...recentTraces];
}

export const dataProvider = skCreateDataProvider({
  apiUrl: API_URL,
  getHeaders: getAuthHeaders,
  onUnauthorizedRefresh: refreshAuthSession,
  onForbidden: () => {
    void skFetchAccess({ apiUrl: API_URL, getHeaders: getAuthHeaders, force: true });
  },
  onTrace: (t) => {
    const trace: HttpTrace = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      method: t.method,
      url: t.url,
      status: t.status,
      timestamp: new Date().toLocaleTimeString("en-GB", { hour12: false }),
    };
    recentTraces.unshift(trace);
    if (recentTraces.length > 8) recentTraces.pop();
    listeners.forEach((fn) => fn(trace));
  },
});
