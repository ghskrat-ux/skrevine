/** Built-in AI task: suggest new rows/items based on existing table context. */
import { z } from "zod";
import type { SkAiTaskDef } from "../types";

const suggestPartRowSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
  })
  .catchall(z.unknown());

export const suggestPartsTask: SkAiTaskDef = {
  id: "suggestParts",
  label: "اقتراح سجلات أو أجزاء جديدة",
  labelEn: "Suggest New Items / Parts",
  description: "يقترح صفوفاً أو عناصر جديدة مكملة للبيانات الحالية.",
  descriptionEn: "Suggests new complementary rows or parts based on existing data.",
  mode: "both",
  template:
    "اعتماداً على البيانات الحالية وتوجيه المستخدم، اقترح سجلات أو أجزاء جديدة مفيدة ومكملة. للسجلات الجديدة لا تضع `id` (أو اتركه محذوفاً)، واستخدم نفس أسماء الأعمدة في الجدول.",
  templateEn:
    "Based on the existing rows and user instruction, suggest useful new records or parts. Omit `id` for new rows and reuse the table's column keys.",
  responseSchemaDescription:
    'مصفوفة JSON:\n`[{ "<عمود_1>": "<قيمة>", "<عمود_2>": "<قيمة>" }]` (بدون `id` للسجلات الجديدة، أو مع `id` أصلي لتعديل صف موجود).',
  schema: z.union([z.array(suggestPartRowSchema), z.object({ rows: z.array(suggestPartRowSchema) })]),
  source: "builtin",
};
