/** Validates and coerces mapped spreadsheet cells against ResourceDefinition field schemas. */
import type { SkImportColumnMapping, SkImportEvaluatedRow, SkImportWritableField } from "./types";

export function skNormalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function normalizeLookupToken(val: string): string {
  return skNormalizeDigits(val)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .trim()
    .toLowerCase();
}

function isBlank(val: unknown): boolean {
  return val === undefined || val === null || String(val).trim() === "";
}

function parseBoolValue(raw: unknown): { ok: true; value: boolean } | { ok: false } {
  if (typeof raw === "boolean") return { ok: true, value: raw };
  if (typeof raw === "number") {
    if (raw === 1) return { ok: true, value: true };
    if (raw === 0) return { ok: true, value: false };
    return { ok: false };
  }
  const token = normalizeLookupToken(String(raw));
  if (["true", "1", "yes", "y", "on", "نعم", "صح", "مفعل", "مفعّل"].includes(token)) {
    return { ok: true, value: true };
  }
  if (["false", "0", "no", "n", "off", "لا", "خطأ", "غير مفعل", "معطل"].includes(token)) {
    return { ok: true, value: false };
  }
  return { ok: false };
}

function parseNumberValue(
  raw: unknown,
  isInt: boolean
): { ok: true; value: number } | { ok: false } {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return { ok: false };
    if (isInt && !Number.isInteger(raw)) return { ok: false };
    return { ok: true, value: raw };
  }
  const cleaned = skNormalizeDigits(String(raw)).replace(/[,\s٬]/g, "").trim();
  if (!cleaned) return { ok: false };
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return { ok: false };
  if (isInt && !Number.isInteger(n)) return { ok: false };
  return { ok: true, value: n };
}

function parseDateValue(
  raw: unknown,
  withTime: boolean
): { ok: true; value: string } | { ok: false } {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return { ok: false };
    return { ok: true, value: withTime ? raw.toISOString() : raw.toISOString().slice(0, 10) };
  }
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 1) {
    const excelEpochMs = Date.UTC(1899, 11, 30) + Math.round(raw * 86400 * 1000);
    const dt = new Date(excelEpochMs);
    if (!Number.isNaN(dt.getTime())) {
      return { ok: true, value: withTime ? dt.toISOString() : dt.toISOString().slice(0, 10) };
    }
  }
  const str = skNormalizeDigits(String(raw)).trim();
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return { ok: false };
  if (!withTime && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return { ok: true, value: str };
  }
  return { ok: true, value: withTime ? parsed.toISOString() : parsed.toISOString().slice(0, 10) };
}

export interface SkCoerceRowResult {
  values: Record<string, unknown>;
  presentFields: Set<string>;
  errors: string[];
  missingRequired: string[];
}

export function skCoerceAndValidateImportRow(
  rawRow: Record<string, unknown>,
  mapping: SkImportColumnMapping,
  writableFields: SkImportWritableField[],
  isAr = true
): SkCoerceRowResult {
  const values: Record<string, unknown> = {};
  const presentFields = new Set<string>();
  const errors: string[] = [];
  const missingRequired: string[] = [];

  for (const field of writableFields) {
    const sourceCol = mapping[field.key];
    if (!sourceCol) {
      if (field.required) {
        missingRequired.push(field.key);
      }
      continue;
    }

    const rawVal = rawRow[sourceCol];
    if (isBlank(rawVal)) {
      if (field.required) {
        missingRequired.push(field.key);
      }
      continue;
    }

    presentFields.add(field.key);
    const fieldName = isAr ? field.label : field.labelEn ?? field.label;

    if (field.options && field.options.length > 0) {
      const token = normalizeLookupToken(String(rawVal));
      const matchedOpt = field.options.find(
        (opt) =>
          normalizeLookupToken(opt.value) === token ||
          normalizeLookupToken(opt.label) === token ||
          (opt.labelEn ? normalizeLookupToken(opt.labelEn) === token : false)
      );
      if (!matchedOpt) {
        errors.push(
          isAr
            ? `القيمة "${String(rawVal)}" غير صالحة للحقل "${fieldName}"`
            : `Invalid option "${String(rawVal)}" for "${fieldName}"`
        );
        continue;
      }
      if (field.type === "int" || field.type === "decimal") {
        const parsed = parseNumberValue(matchedOpt.value, field.type === "int");
        values[field.key] = parsed.ok ? parsed.value : matchedOpt.value;
      } else {
        values[field.key] = matchedOpt.value;
      }
      continue;
    }

    if (field.type === "bool" || field.cellType === "boolean") {
      const res = parseBoolValue(rawVal);
      if (!res.ok) {
        errors.push(
          isAr
            ? `القيمة "${String(rawVal)}" ليست منطقية (نعم/لا) في "${fieldName}"`
            : `Invalid boolean "${String(rawVal)}" in "${fieldName}"`
        );
      } else {
        values[field.key] = res.value;
      }
      continue;
    }

    if (field.type === "int" || field.type === "decimal") {
      const res = parseNumberValue(rawVal, field.type === "int");
      if (!res.ok) {
        errors.push(
          isAr
            ? `القيمة "${String(rawVal)}" ليست رقماً صالحاً في "${fieldName}"`
            : `Invalid number "${String(rawVal)}" in "${fieldName}"`
        );
      } else {
        values[field.key] = res.value;
      }
      continue;
    }

    if (field.type === "date" || field.type === "datetime") {
      const res = parseDateValue(rawVal, field.type === "datetime");
      if (!res.ok) {
        errors.push(
          isAr
            ? `تاريخ غير صالح "${String(rawVal)}" في "${fieldName}"`
            : `Invalid date "${String(rawVal)}" in "${fieldName}"`
        );
      } else {
        values[field.key] = res.value;
      }
      continue;
    }

    values[field.key] = String(rawVal).trim();
  }

  return { values, presentFields, errors, missingRequired };
}

function escapeCsvCell(val: unknown): string {
  const s = val === undefined || val === null ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function skBuildRejectedRowsCsv(
  rows: SkImportEvaluatedRow[],
  headers: string[],
  isAr = true
): string {
  const rejected = rows.filter((r) => r.status === "error" || r.status === "conflict");
  const statusCol = isAr ? "الحالة" : "Status";
  const reasonCol = isAr ? "السبب / الأخطاء" : "Reason / Errors";
  const rowNumCol = isAr ? "رقم الصف" : "Row #";

  const outHeaders = [rowNumCol, statusCol, reasonCol, ...headers];
  const lines = [outHeaders.map(escapeCsvCell).join(",")];

  for (const r of rejected) {
    const errText = [...r.errors, ...(r.reason ? [r.reason] : [])].join(" | ");
    const line = [
      escapeCsvCell(r.rowNumber),
      escapeCsvCell(r.status),
      escapeCsvCell(errText),
      ...headers.map((h) => escapeCsvCell(r.rawRow[h])),
    ];
    lines.push(line.join(","));
  }

  return `\uFEFF${lines.join("\r\n")}`;
}
