/** Built-in AI task: translate text fields while preserving IDs and structure. */
import { z } from "zod";
import type { SkAiTaskDef } from "../types";

const translateRowSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
  })
  .catchall(z.unknown());

export const translateTask: SkAiTaskDef = {
  id: "translate",
  label: "ترجمة النصوص",
  labelEn: "Translate Text",
  description: "يترجم الحقول النصية المحددة مع الحفاظ على المعنى والمعرّفات.",
  descriptionEn: "Translates selected text fields while preserving meaning and IDs.",
  mode: "update",
  template:
    "ترجم الحقول النصية في كل صف إلى اللغة المطلوبة في توجيه المستخدم بدقة وأسلوب احترافي. لا تغيّر الأرقام أو المعرّفات `id` أو القيم البرمجية.",
  templateEn:
    "Translate the text fields of each row to the language requested by the user. Keep numbers, codes, and exact `id` values unchanged.",
  responseSchemaDescription:
    'مصفوفة JSON:\n`[{ "id": "<نفس id الأصلي>", "<اسم الحقل النصي>": "<النص المترجم>" }]`',
  schema: z.union([z.array(translateRowSchema), z.object({ rows: z.array(translateRowSchema) })]),
  source: "builtin",
};
