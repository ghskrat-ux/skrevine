/** Builds single-message, chunked AI prompts combining task template, user instructions, data, and response schema. */
import type { SkResourceDefinition, SkResponsiveColumn } from "../table/core/types";
import type { SkAiPromptBatch, SkAiTaskDef } from "./types";

export const DEFAULT_MAX_AI_ROWS = 25;
export const DEFAULT_MAX_AI_CHARS = 12_000;

export interface SkBuildPromptInput<TData = Record<string, unknown>> {
  task: SkAiTaskDef<TData>;
  userPrompt?: string;
  rows: TData[];
  columns: SkResponsiveColumn<TData>[];
  selectedColumnKeys: string[];
  resourceDefinition?: SkResourceDefinition | null;
  maxRows?: number;
  maxChars?: number;
  isAr?: boolean;
}

export function skFilterPromptColumns<TData = Record<string, unknown>>(
  columns: SkResponsiveColumn<TData>[],
  selectedColumnKeys: string[],
  resourceDefinition?: SkResourceDefinition | null
): SkResponsiveColumn<TData>[] {
  const selectedSet = new Set(selectedColumnKeys);
  const sensitiveSet = new Set(resourceDefinition?.sensitiveFields ?? []);

  return columns.filter((col) => {
    if (col.key === "id") return true;
    if (!selectedSet.has(col.key)) return false;
    if (col.sensitive === true || sensitiveSet.has(col.key)) return false;
    const def = resourceDefinition?.fields[col.key];
    if (def?.sensitive === true || def?.read === false) return false;
    return true;
  });
}

function projectRowForPrompt<TData = Record<string, unknown>>(
  row: TData,
  allowedCols: SkResponsiveColumn<TData>[],
  primaryKey: string
): Record<string, unknown> {
  const src = row as Record<string, unknown>;
  const out: Record<string, unknown> = {
    id: src.id ?? src[primaryKey],
  };
  for (const col of allowedCols) {
    if (col.key === "id") continue;
    out[col.key] = src[col.key] ?? null;
  }
  return out;
}

function renderSinglePromptText(params: {
  task: SkAiTaskDef<any>;
  userPrompt: string;
  payloadRows: Record<string, unknown>[];
  batchIndex: number;
  batchTotal: number;
  isAr: boolean;
}): string {
  const { task, userPrompt, payloadRows, batchIndex, batchTotal, isAr } = params;
  const templateText = isAr ? task.template : task.templateEn ?? task.template;
  const dataJson = JSON.stringify(payloadRows, null, 2);

  if (isAr) {
    const batchHeader =
      batchTotal > 1 ? `=== الدفعة ${batchIndex} من ${batchTotal} ===\n\n` : "";
    const userSection = userPrompt.trim()
      ? `## توجيه المستخدم\n${userPrompt.trim()}\n\n`
      : "";
    return [
      `${batchHeader}## المهمة: ${task.label}`,
      templateText,
      "",
      userSection + `## البيانات (${payloadRows.length} صف)\n\`\`\`json\n${dataJson}\n\`\`\``,
      "",
      `## مخطط الرد المطلوب\n${task.responseSchemaDescription}`,
      "",
      "## قواعد صارمة للمخرجات",
      "- أرجع JSON صالحاً فقط بلا أي شرح أو مقدمات أو نص إضافي قبل أو بعد JSON.",
      task.mode === "create"
        ? "- لا تكرر معرفات id موجودة؛ يمكنك حذف id للسجلات الجديدة."
        : "- أعد حقل `id` لكل صف كما هو بالضبط دون تغيير أو حذف.",
      "- لا تغيّر أسماء الحقول المطلوبة في المخطط ولا تُضِف حقولاً غير مصرح بها.",
      batchTotal > 1
        ? `- هذه الرسالة تمثل الدفعة ${batchIndex} من ${batchTotal}. عالج هذه الصفوف فقط.`
        : "",
    ]
      .filter((line) => line !== undefined && line !== "")
      .join("\n");
  }

  const batchHeader = batchTotal > 1 ? `=== Batch ${batchIndex} of ${batchTotal} ===\n\n` : "";
  const userSection = userPrompt.trim() ? `## User Instructions\n${userPrompt.trim()}\n\n` : "";
  return [
    `${batchHeader}## Task: ${task.labelEn ?? task.label}`,
    templateText,
    "",
    userSection + `## Input Data (${payloadRows.length} rows)\n\`\`\`json\n${dataJson}\n\`\`\``,
    "",
    `## Required Response Schema\n${task.responseSchemaDescription}`,
    "",
    "## Strict Output Rules",
    "- Return valid JSON ONLY with zero prose, explanation, or extra text before/after JSON.",
    task.mode === "create"
      ? "- Do not duplicate existing IDs; omit `id` for new rows."
      : "- Preserve every row's exact `id` field unchanged.",
    "- Do not rename schema keys or introduce unauthorized fields.",
    batchTotal > 1 ? `- This is batch ${batchIndex} of ${batchTotal}. Process only these rows.` : "",
  ]
    .filter((line) => line !== undefined && line !== "")
    .join("\n");
}

export function skBuildPrompt<TData = Record<string, unknown>>({
  task,
  userPrompt = "",
  rows,
  columns,
  selectedColumnKeys,
  resourceDefinition,
  maxRows = DEFAULT_MAX_AI_ROWS,
  maxChars = DEFAULT_MAX_AI_CHARS,
  isAr = true,
}: SkBuildPromptInput<TData>): SkAiPromptBatch[] {
  const safeMaxRows = Math.max(1, Math.floor(maxRows));
  const safeMaxChars = Math.max(500, Math.floor(maxChars));
  const primaryKey = resourceDefinition?.primaryKey ?? "id";
  const allowedCols = skFilterPromptColumns(columns, selectedColumnKeys, resourceDefinition);

  const projectedRows = rows.map((row) => projectRowForPrompt(row, allowedCols, primaryKey));
  if (projectedRows.length === 0) {
    return [];
  }

  // Split greedily by both maxRows and maxChars
  const groups: Record<string, unknown>[][] = [];
  let current: Record<string, unknown>[] = [];

  for (const row of projectedRows) {
    const candidate = [...current, row];
    const probeText = renderSinglePromptText({
      task,
      userPrompt,
      payloadRows: candidate,
      batchIndex: 1,
      batchTotal: 2, // reserve header length for multi-batch numbering
      isAr,
    });
    if (
      current.length > 0 &&
      (candidate.length > safeMaxRows || probeText.length > safeMaxChars)
    ) {
      groups.push(current);
      current = [row];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) groups.push(current);

  const total = groups.length;
  return groups.map((group, idx) => {
    const prompt = renderSinglePromptText({
      task,
      userPrompt,
      payloadRows: group,
      batchIndex: idx + 1,
      batchTotal: total,
      isAr,
    });
    return {
      index: idx + 1,
      total,
      rowCount: group.length,
      charCount: prompt.length,
      prompt,
      rowIds: group.map((r, rIdx) => (r.id as string | number) ?? `row-${idx}-${rIdx}`),
    };
  });
}
