/** AI task registry supporting built-in tasks, custom registration, and server `ai_tasks` definitions. */
import { z } from "zod";
import { classifyTask } from "./tasks/classify";
import { cleanDataTask } from "./tasks/cleanData";
import { extractFieldsTask } from "./tasks/extractFields";
import { suggestPartsTask } from "./tasks/suggestParts";
import { translateTask } from "./tasks/translate";
import type { SkAiJsonFieldSpec, SkAiServerTaskDef, SkAiTaskDef } from "./types";

const BUILTIN_TASKS: SkAiTaskDef[] = [
  classifyTask,
  translateTask,
  cleanDataTask,
  extractFieldsTask,
  suggestPartsTask,
];

const taskRegistry = new Map<string, SkAiTaskDef>(
  BUILTIN_TASKS.map((task) => [task.id, task])
);

function fieldSpecToZod(spec: SkAiJsonFieldSpec): z.ZodTypeAny {
  if (typeof spec === "string") {
    switch (spec) {
      case "number":
        return z.number().finite().nullable().optional();
      case "boolean":
        return z.boolean().nullable().optional();
      case "string[]":
        return z.array(z.string()).nullable().optional();
      case "number[]":
        return z.array(z.number().finite()).nullable().optional();
      case "string":
      default:
        return z.string().nullable().optional();
    }
  }

  let base: z.ZodTypeAny;
  if (spec.type === "number") {
    let n = z.number().finite();
    if (typeof spec.min === "number") n = n.min(spec.min);
    if (typeof spec.max === "number") n = n.max(spec.max);
    base = n;
  } else if (spec.type === "boolean") {
    base = z.boolean();
  } else if (spec.type === "enum" && Array.isArray(spec.values) && spec.values.length > 0) {
    base = z.enum(spec.values as [string, ...string[]]);
  } else if (spec.type === "array") {
    base = z.array(z.unknown());
  } else {
    base = z.string();
  }

  return spec.required ? base : base.nullable().optional();
}

export function skCompileServerAiTask(def: SkAiServerTaskDef): SkAiTaskDef {
  const shape: Record<string, z.ZodTypeAny> = {
    id:
      def.mode === "update"
        ? z.union([z.string(), z.number()])
        : z.union([z.string(), z.number()]).optional(),
  };

  for (const [fieldKey, spec] of Object.entries(def.responseSchema ?? {})) {
    if (fieldKey === "id") continue;
    shape[fieldKey] = fieldSpecToZod(spec);
  }

  const rowSchema = z.object(shape).catchall(z.unknown());
  const schemaDesc = JSON.stringify(
    {
      id: def.mode === "create" ? "(omit for new rows)" : "<exact row id>",
      ...(def.responseSchema ?? {}),
    },
    null,
    2
  );

  return {
    id: def.id,
    label: def.label,
    labelEn: def.labelEn ?? def.label,
    description: def.description,
    descriptionEn: def.descriptionEn,
    mode: def.mode,
    template: def.template,
    responseSchemaDescription: `مصفوفة JSON من الكائنات وفق الشكل:\n\`\`\`json\n[${schemaDesc}]\n\`\`\``,
    schema: z.union([z.array(rowSchema), z.object({ rows: z.array(rowSchema) })]),
    defaultEditableFields: Object.keys(def.responseSchema ?? {}),
    source: "server",
  };
}

export function skRegisterAiTask(task: SkAiTaskDef): void {
  taskRegistry.set(task.id, task);
}

export function skGetAiTask(id?: string | null): SkAiTaskDef | undefined {
  if (!id) return undefined;
  return taskRegistry.get(id);
}

export function skListAiTasks(): SkAiTaskDef[] {
  return Array.from(taskRegistry.values());
}

export function skMergeAiTasks(
  serverTasks?: SkAiServerTaskDef[] | null,
  extraTasks?: SkAiTaskDef[] | null
): SkAiTaskDef[] {
  const merged = new Map<string, SkAiTaskDef>();
  for (const task of taskRegistry.values()) {
    merged.set(task.id, task);
  }
  if (serverTasks) {
    for (const def of serverTasks) {
      if (def?.id && def?.template && def?.mode) {
        merged.set(def.id, skCompileServerAiTask(def));
      }
    }
  }
  if (extraTasks) {
    for (const task of extraTasks) {
      if (task?.id) {
        merged.set(task.id, task);
      }
    }
  }
  return Array.from(merged.values());
}
