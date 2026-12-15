/** Public exports for effective access evaluation and feature gating. */
export { skCan } from "./skCan";
export { DEFAULT_SK_PERMISSION_OPS, skResolvePermissionName } from "./skPermissionMap";
export {
  skGetCachedAccess,
  skSetCachedAccess,
  skClearAccess,
  skFetchAccess,
  skUseAccess,
} from "./skUseAccess";
export type { SkUseAccessOptions } from "./skUseAccess";
export { skResolveFeatures } from "./skResolveFeatures";
export type { SkResolveFeaturesInput } from "./skResolveFeatures";
