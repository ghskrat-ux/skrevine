/** Builds sanitized bulk update patches containing only toggled writable fields. */
import { SK_NON_BULK_MEDIA_TYPES } from "../../media/types";
import { skIsFieldWritable } from "../contract/skResourceDefinition";
import type { SkResourceDefinition } from "../core/types";
import type { SkImportWritableField } from "../import/types";
import type { SkBulkEditFieldDraft } from "./types";

export interface SkBuildBulkPatchInput {
  fieldDrafts: Record<string, SkBulkEditFieldDraft>;
  writableFields: SkImportWritableField[];
  resourceDefinition?: SkResourceDefinition | null;
}

export function skBuildBulkPatch({
  fieldDrafts,
  writableFields,
  resourceDefinition,
}: SkBuildBulkPatchInput): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  const primaryKey = resourceDefinition?.primaryKey ?? "id";
  const sensitiveSet = new Set(resourceDefinition?.sensitiveFields ?? []);

  for (const field of writableFields) {
    if (field.key === primaryKey || field.key === "id") continue;
    if ((SK_NON_BULK_MEDIA_TYPES as readonly string[]).includes(field.type)) continue;
    if (field.cellType && (SK_NON_BULK_MEDIA_TYPES as readonly string[]).includes(field.cellType)) {
      continue;
    }
    const def = resourceDefinition?.fields[field.key];
    if (def) {
      if (!skIsFieldWritable(def)) continue;
      if (def.sensitive === true || sensitiveSet.has(field.key)) continue;
    }

    const draft = fieldDrafts[field.key];
    if (!draft || !draft.enabled) continue;

    if (draft.clear) {
      if (field.required) continue;
      patch[field.key] = null;
      continue;
    }

    if (field.type === "bool" || field.cellType === "boolean") {
      patch[field.key] = Boolean(draft.value);
    } else if (field.type === "int" || field.type === "decimal") {
      if (draft.value === "" || draft.value === undefined || draft.value === null) continue;
      const num = Number(draft.value);
      if (!Number.isFinite(num)) continue;
      if (field.type === "int" && !Number.isInteger(num)) continue;
      patch[field.key] = num;
    } else {
      if (draft.value === undefined || draft.value === null || String(draft.value) === "") {
        continue;
      }
      patch[field.key] = String(draft.value);
    }
  }

  return patch;
}

export function skBuildBulkUpdateOps(
  selectedIds: Array<string | number>,
  patch: Record<string, unknown>
): Array<{ id: string | number } & Record<string, unknown>> {
  if (selectedIds.length === 0 || Object.keys(patch).length === 0) return [];
  return selectedIds.map((id) => ({
    ...patch,
    id,
  }));
}
