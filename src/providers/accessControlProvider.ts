/** Refine AccessControlProvider backed by skCreateAccessControlProvider over EffectiveAccess. */
import { API_URL } from "../platform";
import { skCreateAccessControlProvider } from "../sk/table";
import { getAuthHeaders } from "./authProvider";

export const accessControlProvider = skCreateAccessControlProvider({
  apiUrl: API_URL,
  getHeaders: getAuthHeaders,
});
