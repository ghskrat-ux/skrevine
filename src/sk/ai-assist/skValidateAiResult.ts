/** Layered AI response validator: JSON extraction -> Zod schema -> semantic/permission rules + repair prompt builder. */
import type { SkResourceDefinition, SkResponsiveColumn } from "../table/core/types";
import { skIsFieldWritable } from "../table/contract/skResourceDefinition";
import { skExtractJson } from "./skExtractJson";
import type {
  SkAiReviewRow,
  SkAiTaskDef,
  SkAiValidationIssue,
  SkAiValidationResult,
} from "./types";

export interface SkValidateAiResultInput<TData = Record<string, unknown>> {
  rawInput: string;
  task: SkAiTaskDef<TData>;
  existingRows: TData[];
  columns: SkResponsiveColumn<TData>[];
  resourceDefinition?: SkResourceDefinition | null;
  allowedWritableFields?: string[];
  canCreate?: boolean;
  canUpdate?: boolean;
  isAr?: boolean;
}

function normalizeRowsPayload(parsed: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(parsed)) {
    return parsed.every((item) => item && typeof item === "object" && !Array.isArray(item))
      ? (parsed as Record<string, unknown>[])
      : null;
  }
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.rows)) {
      return obj.rows as Record<string, unknown>[];
    }
    if (Array.isArray(obj.items)) {
      return obj.items as Record<string, unknown>[];
    }
    if (Array.isArray(obj.data)) {
      return obj.data as Record<string, unknown>[];
    }
  }
  return null;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if ((a === null || a === undefined || a === "") && (b === null || b === undefined || b === "")) {
    return true;
  }
  if (typeof a === "object" || typeof b === "object") {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return String(a) === String(b);
}

export function skBuildRepairPrompt(
  issues: SkAiValidationIssue[],
  task?: Pick<SkAiTaskDef, "id" | "label" | "responseSchemaDescription">,
  extractErrorMessage?: string,
  isAr = true
): string {
  const lines: string[] = [];
  if (isAr) {
    lines.push("الرد السابق لم يجتز التحقق للأسباب التالية:");
    if (extractErrorMessage) {
      lines.push(`- [JSON] ${extractErrorMessage}`);
    }
    for (const issue of issues) {
      const ref = issue.id !== undefined ? `الصف #${issue.rowIndex + 1} (id=${issue.id})` : `الصف #${issue.rowIndex + 1}`;
      const fld = issue.field ? ` / الحقل "${issue.field}"` : "";
      lines.push(`- ${ref}${fld}: [${issue.code}] ${issue.message}`);
    }
    lines.push("");
    if (task?.responseSchemaDescription) {
      lines.push(`المخطط المطلوب:\n${task.responseSchemaDescription}\n`);
    }
    lines.push("يرجى تصحيح هذه الأخطاء وإرجاع JSON صالح فقط بلا أي شرح أو نص إضافي.");
    return lines.join("\n");
  }

  lines.push("Your previous response failed validation with these errors:");
  if (extractErrorMessage) {
    lines.push(`- [JSON] ${extractErrorMessage}`);
  }
  for (const issue of issues) {
    const ref = issue.id !== undefined ? `Row #${issue.rowIndex + 1} (id=${issue.id})` : `Row #${issue.rowIndex + 1}`;
    const fld = issue.field ? ` / field "${issue.field}"` : "";
    lines.push(`- ${ref}${fld}: [${issue.code}] ${issue.message}`);
  }
  lines.push("");
  if (task?.responseSchemaDescription) {
    lines.push(`Expected schema:\n${task.responseSchemaDescription}\n`);
  }
  lines.push("Fix these errors and return valid JSON ONLY with no prose or explanation.");
  return lines.join("\n");
}

export function skValidateAiResult<TData = Record<string, unknown>>({
  rawInput,
  task,
  existingRows,
  columns,
  resourceDefinition,
  allowedWritableFields,
  canCreate = true,
  canUpdate = true,
  isAr = true,
}: SkValidateAiResultInput<TData>): SkAiValidationResult<TData> {
  // Layer 1: JSON extraction
  const extracted = skExtractJson(rawInput, isAr);
  if (!extracted.ok) {
    const issue: SkAiValidationIssue = {
      rowIndex: 0,
      code: "INVALID_JSON",
      message: extracted.errorMessage ?? (isAr ? "JSON غير صالح." : "Invalid JSON."),
    };
    return {
      ok: false,
      extractError: extracted,
      rows: [],
      issues: [issue],
      summary: { total: 0, newCount: 0, updateCount: 0, unchangedCount: 0, errorCount: 1 },
      repairPrompt: skBuildRepairPrompt([issue], task, extracted.errorMessage, isAr),
    };
  }

  // Layer 2: Zod schema validation
  const schemaRes = task.schema.safeParse(extracted.data);
  const allIssues: SkAiValidationIssue[] = [];
  if (!schemaRes.success) {
    for (const err of schemaRes.error.issues) {
      const pathParts = err.path;
      const firstNum = typeof pathParts[0] === "number" ? pathParts[0] : typeof pathParts[1] === "number" ? pathParts[1] : 0;
      const lastPart = pathParts[pathParts.length - 1];
      const fieldName: string | undefined = typeof lastPart === "string" ? lastPart : undefined;
      allIssues.push({
        rowIndex: firstNum,
        field: fieldName,
        code: "SCHEMA_ERROR",
        message: err.message,
      });
    }
    return {
      ok: false,
      rows: [],
      issues: allIssues,
      summary: {
        total: 0,
        newCount: 0,
        updateCount: 0,
        unchangedCount: 0,
        errorCount: allIssues.length,
      },
      repairPrompt: skBuildRepairPrompt(allIssues, task, undefined, isAr),
    };
  }

  const parsedRows = normalizeRowsPayload(schemaRes.data);
  if (!parsedRows) {
    const issue: SkAiValidationIssue = {
      rowIndex: 0,
      code: "SCHEMA_ERROR",
      message: isAr
        ? "يجب أن يكون الرد مصفوفة JSON أو كائناً يحتوي على `rows`."
        : "Response must be a JSON array or an object containing `rows`.",
    };
    return {
      ok: false,
      rows: [],
      issues: [issue],
      summary: { total: 0, newCount: 0, updateCount: 0, unchangedCount: 0, errorCount: 1 },
      repairPrompt: skBuildRepairPrompt([issue], task, undefined, isAr),
    };
  }

  // Layer 3: Semantic & permission rules
  const primaryKey = resourceDefinition?.primaryKey ?? "id";
  const existingMap = new Map<string, TData>();
  for (const row of existingRows) {
    const rec = row as Record<string, unknown>;
    const idVal = rec.id ?? rec[primaryKey];
    if (idVal !== undefined && idVal !== null) {
      existingMap.set(String(idVal), row);
    }
  }

  const sensitiveSet = new Set(resourceDefinition?.sensitiveFields ?? []);
  const colMap = new Map(columns.map((c) => [c.key, c]));
  const allowedWritableSet = allowedWritableFields ? new Set(allowedWritableFields) : null;

  const reviewRows: SkAiReviewRow<TData>[] = [];
  const ctx = { existingRowsById: existingMap, resourceDefinition, columns, isAr };

  parsedRows.forEach((rawRow, rowIndex) => {
    const rowIssues: SkAiValidationIssue[] = [];
    const rawId = rawRow.id;
    const hasId = rawId !== undefined && rawId !== null && String(rawId).trim() !== "";
    const existing = hasId ? existingMap.get(String(rawId)) : undefined;

    if (task.mode === "update") {
      if (!hasId) {
        rowIssues.push({
          rowIndex,
          code: "MISSING_ID",
          field: "id",
          message: isAr ? "حقل id إلزامي لوظيفة التحديث." : "The `id` field is required for update tasks.",
        });
      } else if (!existing) {
        rowIssues.push({
          rowIndex,
          id: rawId as string | number,
          code: "UNKNOWN_ID",
          field: "id",
          message: isAr ? `المعرّف "${String(rawId)}" غير موجود في الجدول.` : `ID "${String(rawId)}" does not exist in the table.`,
        });
      }
    } else if (task.mode === "create") {
      if (existing) {
        rowIssues.push({
          rowIndex,
          id: rawId as string | number,
          code: "UPDATE_NOT_ALLOWED",
          field: "id",
          message: isAr ? "هذه الوظيفة مخصّصة للإنشاء فقط ولا تسمح بتعديل صف موجود." : "This task is create-only and cannot update an existing row.",
        });
      }
    } else if (hasId && !existing) {
      rowIssues.push({
        rowIndex,
        id: rawId as string | number,
        code: "UNKNOWN_ID",
        field: "id",
        message: isAr ? `المعرّف "${String(rawId)}" غير موجود في الجدول.` : `ID "${String(rawId)}" was not found in the table.`,
      });
    }

    const isCreateOp = !existing && (task.mode === "create" || (task.mode === "both" && !hasId));
    const isUpdateOp = Boolean(existing) && (task.mode === "update" || task.mode === "both");

    if (isCreateOp && !canCreate) {
      rowIssues.push({
        rowIndex,
        code: "CREATE_NOT_ALLOWED",
        message: isAr ? "لا تملك صلاحية إنشاء سجلات جديدة." : "You do not have permission to create new records.",
      });
    }
    if (isUpdateOp && !canUpdate) {
      rowIssues.push({
        rowIndex,
        id: rawId as string | number,
        code: "UPDATE_NOT_ALLOWED",
        message: isAr ? "لا تملك صلاحية تعديل السجلات." : "You do not have permission to update records.",
      });
    }

    const changedFields: string[] = [];
    const proposed: Record<string, unknown> = { ...rawRow };

    for (const [fieldKey, val] of Object.entries(rawRow)) {
      if (fieldKey === "id" || val === undefined) continue;

      const fieldDef = resourceDefinition?.fields[fieldKey];
      const colDef = colMap.get(fieldKey);
      const origVal = existing ? (existing as Record<string, unknown>)[fieldKey] : undefined;
      const isChanging = isCreateOp || !valuesEqual(origVal, val);

      if (isChanging) {
        if (colDef?.sensitive === true || fieldDef?.sensitive === true || sensitiveSet.has(fieldKey)) {
          rowIssues.push({
            rowIndex,
            id: hasId ? (rawId as string | number) : undefined,
            field: fieldKey,
            code: "SENSITIVE_FIELD",
            message: isAr
              ? `الحقل "${fieldKey}" حساس وممنوع تعديله عبر الذكاء الاصطناعي.`
              : `Field "${fieldKey}" is sensitive and cannot be modified via AI assist.`,
          });
          continue;
        }
        if (fieldDef && !skIsFieldWritable(fieldDef)) {
          rowIssues.push({
            rowIndex,
            id: hasId ? (rawId as string | number) : undefined,
            field: fieldKey,
            code: "READ_ONLY_FIELD",
            message: isAr
              ? `الحقل "${fieldKey}" للقراءة فقط ولا يمكن تعديله.`
              : `Field "${fieldKey}" is read-only and cannot be modified.`,
          });
          continue;
        }
        if (allowedWritableSet && !allowedWritableSet.has(fieldKey)) {
          rowIssues.push({
            rowIndex,
            id: hasId ? (rawId as string | number) : undefined,
            field: fieldKey,
            code: "FORBIDDEN_FIELD",
            message: isAr
              ? `الحقل "${fieldKey}" محجوب بالصلاحيات ولا يمكن تعديله.`
              : `Field "${fieldKey}" is blocked by permissions.`,
          });
          continue;
        }
      }

      // Check enum options if defined
      if (fieldDef?.options && fieldDef.options.length > 0 && val !== null && val !== "") {
        const allowedVals = new Set(fieldDef.options.map((o) => String(o.value)));
        if (!allowedVals.has(String(val))) {
          rowIssues.push({
            rowIndex,
            id: hasId ? (rawId as string | number) : undefined,
            field: fieldKey,
            code: "INVALID_ENUM",
            message: isAr
              ? `القيمة "${String(val)}" غير مسموحة للحقل "${fieldKey}". القيم المسموحة: ${Array.from(allowedVals).join("، ")}.`
              : `Value "${String(val)}" is invalid for "${fieldKey}". Allowed: ${Array.from(allowedVals).join(", ")}.`,
          });
        }
      }

      // Check numeric type & min/max range
      if (fieldDef && (fieldDef.type === "int" || fieldDef.type === "decimal") && val !== null && val !== "") {
        const num = Number(val);
        if (!Number.isFinite(num) || (fieldDef.type === "int" && !Number.isInteger(num))) {
          rowIssues.push({
            rowIndex,
            id: hasId ? (rawId as string | number) : undefined,
            field: fieldKey,
            code: "INVALID_TYPE",
            message: isAr
              ? `الحقل "${fieldKey}" يتوقع قيمة رقمية صالحة.`
              : `Field "${fieldKey}" expects a valid numeric value.`,
          });
        } else {
          if (fieldDef.min !== undefined && num < fieldDef.min) {
            rowIssues.push({
              rowIndex,
              id: hasId ? (rawId as string | number) : undefined,
              field: fieldKey,
              code: "OUT_OF_RANGE",
              message: isAr
                ? `قيمة "${fieldKey}" (${num}) أقل من الحد الأدنى (${fieldDef.min}).`
                : `Value for "${fieldKey}" (${num}) is below minimum (${fieldDef.min}).`,
            });
          }
          if (fieldDef.max !== undefined && num > fieldDef.max) {
            rowIssues.push({
              rowIndex,
              id: hasId ? (rawId as string | number) : undefined,
              field: fieldKey,
              code: "OUT_OF_RANGE",
              message: isAr
                ? `قيمة "${fieldKey}" (${num}) أكبر من الحد الأقصى (${fieldDef.max}).`
                : `Value for "${fieldKey}" (${num}) exceeds maximum (${fieldDef.max}).`,
            });
          }
        }
      }

      if (isChanging) {
        changedFields.push(fieldKey);
      }
    }

    if (task.validate) {
      rowIssues.push(...task.validate(proposed, rowIndex, ctx));
    }

    allIssues.push(...rowIssues);

    const status =
      rowIssues.length > 0
        ? "error"
        : isCreateOp
        ? "new"
        : changedFields.length > 0
        ? "update"
        : "unchanged";

    reviewRows.push({
      key: hasId ? `id-${String(rawId)}-${rowIndex}` : `new-${rowIndex}`,
      rowIndex,
      status,
      id: hasId ? (rawId as string | number) : undefined,
      original: existing,
      proposed,
      changedFields,
      excluded: status === "unchanged",
      errors: rowIssues,
    });
  });

  const summary = {
    total: reviewRows.length,
    newCount: reviewRows.filter((r) => r.status === "new").length,
    updateCount: reviewRows.filter((r) => r.status === "update").length,
    unchangedCount: reviewRows.filter((r) => r.status === "unchanged").length,
    errorCount: reviewRows.filter((r) => r.status === "error").length,
  };

  return {
    ok: allIssues.length === 0,
    rows: reviewRows,
    issues: allIssues,
    summary,
    repairPrompt:
      allIssues.length > 0 ? skBuildRepairPrompt(allIssues, task, undefined, isAr) : "",
  };
}
