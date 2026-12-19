/** Overridable map translating actions/features to permission names. */
import type { SkPermissionAction, SkPermissionMap } from "../core/types";

export const DEFAULT_SK_PERMISSION_OPS: Record<string, string> = {
  list: "list",
  show: "show",
  create: "create",
  edit: "edit",
  delete: "delete",
  export: "export",
  bulkEdit: "edit",
  aiAssist: "edit",
};

export function skResolvePermissionName(
  resource: string,
  action: SkPermissionAction,
  overrideMap?: SkPermissionMap
): string {
  const override = overrideMap?.[action];
  if (override) {
    return override.includes(".") || override === "*" ? override : `${resource}.${override}`;
  }
  const op = DEFAULT_SK_PERMISSION_OPS[action] ?? action;
  return `${resource}.${op}`;
}
