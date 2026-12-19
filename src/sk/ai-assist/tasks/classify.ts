/** Built-in AI task: classify existing records into categories/statuses. */
import { z } from "zod";
import type { SkAiTaskDef } from "../types";

const classifyRowSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
  })
  .catchall(z.unknown());

export const classifyTask: SkAiTaskDef = {
  id: "classify",
  label: "تصنيف السجلات",
  labelEn: "Classify Records",
  description: "يقترح تصنيفاً أو حالة مناسبة لكل صف اعتماداً على بياناته.",
  descriptionEn: "Suggests a category or status for each row based on its content.",
  mode: "update",
  template:
    "قم بتصنيف كل صف من البيانات التالية بناءً على محتواه (مثل الحالة أو الفئة أو الوسوم). احتفظ فقط بالصفوف التي تتضمن تعديلاً أو أعد كل الصفوف مع الحفاظ على `id` كما هو.",
  templateEn:
    "Classify each row below based on its content (e.g., status, category, or tags). Return all rows preserving each row's exact `id`.",
  responseSchemaDescription:
    'مصفوفة JSON من الكائنات، كل كائن يحتوي على:\n`[{ "id": "<نفس id الأصلي>", "<اسم الحقل>": "<القيمة المصنفة>" }]`',
  schema: z.union([z.array(classifyRowSchema), z.object({ rows: z.array(classifyRowSchema) })]),
  source: "builtin",
};
