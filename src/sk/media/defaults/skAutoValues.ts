/** Pure auto-value resolvers for creating new records without overwriting manual user input. */
import type { SkEffectiveAccess } from "../../table/core/types";
import { skGetGeoAdapter } from "../geo/adapters";
import type { SkLocationValue } from "../geo/types";

export type SkAutoValueKind =
  | "now"
  | "today"
  | "currentUser"
  | "currentLocation"
  | "counter"
  | "sequence";

export interface SkAutoValueConfig {
  kind: SkAutoValueKind;
  /** For `currentUser`: pick which property to store. Defaults to `name` then `userId`. */
  userProperty?: "userId" | "name" | "email";
  /** For `counter`/`sequence`: optional server endpoint or prefix. */
  prefix?: string;
  /** Optional custom resolver override (e.g., server sequence endpoint). */
  endpoint?: string;
}

export type SkAutoValueSpec = SkAutoValueKind | SkAutoValueConfig;

export interface SkAutoValueContext {
  access?: SkEffectiveAccess | null;
  now?: Date;
  isAr?: boolean;
  /** Optional callback requesting a server-side counter/sequence value. */
  fetchCounter?: (fieldName: string, config: SkAutoValueConfig) => Promise<string | number | null>;
  /** Optional location override (used in tests or custom adapters). */
  getLocation?: () => Promise<SkLocationValue | null>;
}

export function skNormalizeAutoValueSpec(spec: SkAutoValueSpec): SkAutoValueConfig {
  return typeof spec === "string" ? { kind: spec } : spec;
}

export function skIsEmptyAutoValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

/**
 * Formats a Date as local YYYY-MM-DD (avoiding UTC off-by-one shift for today's date).
 */
export function skFormatLocalToday(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function skResolveSyncAutoValue(
  spec: SkAutoValueSpec,
  ctx: SkAutoValueContext = {}
): string | number | undefined {
  const cfg = skNormalizeAutoValueSpec(spec);
  const now = ctx.now ?? new Date();

  switch (cfg.kind) {
    case "now":
      return now.toISOString();
    case "today":
      return skFormatLocalToday(now);
    case "currentUser": {
      const access = ctx.access;
      if (!access) return undefined;
      if (cfg.userProperty === "email") return access.email ?? access.userId;
      if (cfg.userProperty === "userId") return access.userId;
      return access.name ?? access.email ?? access.userId;
    }
    default:
      return undefined;
  }
}

export async function skResolveAutoValue(
  fieldName: string,
  spec: SkAutoValueSpec,
  ctx: SkAutoValueContext = {}
): Promise<unknown> {
  const cfg = skNormalizeAutoValueSpec(spec);

  if (cfg.kind === "now" || cfg.kind === "today" || cfg.kind === "currentUser") {
    return skResolveSyncAutoValue(cfg, ctx);
  }

  if (cfg.kind === "currentLocation") {
    if (ctx.getLocation) {
      return ctx.getLocation();
    }
    try {
      const adapter = await skGetGeoAdapter();
      return await adapter.getCurrentPosition(
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000, watch: false },
        ctx.isAr ?? true
      );
    } catch {
      // Location is optional — return null silently if denied/unavailable.
      return null;
    }
  }

  if (cfg.kind === "counter" || cfg.kind === "sequence") {
    if (ctx.fetchCounter) {
      try {
        const seq = await ctx.fetchCounter(fieldName, cfg);
        if (seq !== null && seq !== undefined) {
          return cfg.prefix ? `${cfg.prefix}${seq}` : seq;
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  return undefined;
}

/**
 * Merges resolved auto-values into a draft record ONLY where the user has not entered a value.
 * Fields listed in `touchedFields` are never overwritten even if cleared manually.
 */
export function skApplyAutoValuesToDraft(
  draft: Record<string, unknown>,
  resolved: Record<string, unknown>,
  touchedFields?: ReadonlySet<string>
): Record<string, unknown> {
  let changed = false;
  const next: Record<string, unknown> = { ...draft };

  for (const [key, autoVal] of Object.entries(resolved)) {
    if (autoVal === undefined || autoVal === null) continue;
    if (touchedFields?.has(key)) continue;
    if (!skIsEmptyAutoValue(draft[key])) continue;
    next[key] = autoVal;
    changed = true;
  }

  return changed ? next : draft;
}
