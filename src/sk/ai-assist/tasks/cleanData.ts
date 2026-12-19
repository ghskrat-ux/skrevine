/** Built-in AI task: clean and normalize inconsistent row data. */
import { z } from "zod";
import type { SkAiTaskDef } from "../types";

const cleanRowSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
  })
  .catchall(z.unknown());

export const cleanDataTask: SkAiTaskDef = {
  id: "cleanData",
  label: "تنظيف وتنسيق البيانات",
  labelEn: "Clean & Normalize Data",
  description: "يوحّد التنسيق ويزيل المسافات الزائدة والأخطاء الإملائية الواضحة.",
  descriptionEn: "Normalizes formatting, trims whitespace, and fixes obvious typos.",
  mode: "update",
  template:
    "نظّف ونقّح قيم كل صف: أزل المسافات المكررة، وحّد تنسيق التواريخ والأسماء، وصحح الأخطاء الإملائية الواضحة دون اختلاق بيانات غير موجودة.",
  templateEn:
    "Clean and normalize each row: trim extra spaces, unify naming/date formats, and fix obvious typos without inventing new facts.",
  responseSchemaDescription:
    'مصفوفة JSON:\n`[{ "id": "<نفس id الأصلي>", "<اسم الحقل المعدّل>": "<القيمة المنظّفة>" }]`',
  schema: z.union([z.array(cleanRowSchema), z.object({ rows: z.array(cleanRowSchema) })]),
  source: "builtin",
};
