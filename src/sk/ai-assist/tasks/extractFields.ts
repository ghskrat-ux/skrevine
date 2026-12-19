/** Built-in AI task: extract structured fields from free-form text columns. */
import { z } from "zod";
import type { SkAiTaskDef } from "../types";

const extractRowSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
  })
  .catchall(z.unknown());

export const extractFieldsTask: SkAiTaskDef = {
  id: "extractFields",
  label: "استخراج حقول منظّمة",
  labelEn: "Extract Structured Fields",
  description: "يستخرج قيماً مهيكلة من النصوص الحرة ويضعها في أعمدة محددة.",
  descriptionEn: "Extracts structured values from free-form text into target columns.",
  mode: "update",
  template:
    "اقرأ النصوص الحرة في كل صف واستخرج الحقول المطلوبة بدقة كما وردت في توجيه المستخدم. إذا لم تتوفر قيمة لحقل معين فاتركه null.",
  templateEn:
    "Read the free-text columns in each row and extract the requested structured fields. Use null when a value is not present.",
  responseSchemaDescription:
    'مصفوفة JSON:\n`[{ "id": "<نفس id الأصلي>", "<الحقل المستخرج>": "<القيمة أو null>" }]`',
  schema: z.union([z.array(extractRowSchema), z.object({ rows: z.array(extractRowSchema) })]),
  source: "builtin",
};
