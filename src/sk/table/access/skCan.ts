/** Evaluates permissions with wildcard "*" support and deny-wins precedence. */
import type { SkEffectiveAccess } from "../core/types";

function matchesPermissionPattern(pattern: string, target: string): boolean {
  if (pattern === "*") return true;
  if (pattern === target) return true;
  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, -1);
    return target.startsWith(prefix);
  }
  return false;
}

export function skCan(access: SkEffectiveAccess | null | undefined, perm: string): boolean {
  if (!access || !perm) return false;

  const denyList = access.deny ?? [];
  for (const rule of denyList) {
    if (matchesPermissionPattern(rule, perm)) {
      return false;
    }
  }

  const allowList = access.permissions ?? [];
  for (const rule of allowList) {
    if (matchesPermissionPattern(rule, perm)) {
      return true;
    }
  }

  return false;
}
