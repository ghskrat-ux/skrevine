/** Refine accessControlProvider backed by cached EffectiveAccess and skPermissionMap. */
import type { AccessControlProvider } from "@refinedev/core";
import type { SkEffectiveAccess, SkPermissionMap } from "../core/types";
import { skCan } from "../access/skCan";
import { skResolvePermissionName } from "../access/skPermissionMap";
import { skFetchAccess, skGetCachedAccess } from "../access/skUseAccess";

export interface SkAccessControlProviderOptions {
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  getAccess?: () => SkEffectiveAccess | null;
  permissionMap?: SkPermissionMap;
}

export function skCreateAccessControlProvider({
  apiUrl = "/api",
  getHeaders,
  getAccess,
  permissionMap,
}: SkAccessControlProviderOptions = {}): AccessControlProvider {
  return {
    can: async ({ resource, action, params }) => {
      let access = getAccess ? getAccess() : skGetCachedAccess();
      if (!access) {
        access = await skFetchAccess({ apiUrl, getHeaders });
      }

      const targetResource = resource || "default";
      const customMap = (params?.permissionMap as SkPermissionMap | undefined) ?? permissionMap;
      const requiredPerm = skResolvePermissionName(targetResource, action, customMap);
      const allowed = skCan(access, requiredPerm);

      if (allowed) {
        return { can: true };
      }

      return {
        can: false,
        reason: `Missing permission: ${requiredPerm}`,
      };
    },
  };
}
