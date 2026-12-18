/** Classifies import rows against existing records with normalization, duplicates, and conflicts. */
import type {
  SkImportCellDiff,
  SkImportColumnMapping,
  SkImportEvaluatedRow,
  SkImportMatchNormalizerOptions,
  SkImportMatchPolicy,
  SkImportPreviewSummary,
  SkImportRowStatus,
  SkImportWritableField,
} from "./types";
import { skCoerceAndValidateImportRow, skNormalizeDigits } from "./skValidateImportRow";

export function skNormalizeMatchValue(
  value: unknown,
  opts: SkImportMatchNormalizerOptions
): string {
  if (value === undefined || value === null) return "";
  let s = String(value);
  if (opts.normalizeArabicDigits) {
    s = skNormalizeDigits(s);
  }
  if (opts.trimWhitespace) {
    s = s.trim().replace(/\s+/g, " ");
  }
  if (opts.ignoreCase) {
    s = s.toLowerCase();
  }
  return s;
}

export function skBuildCompositeMatchKey(
  record: Record<string, unknown>,
  matchKeys: string[],
  opts: SkImportMatchNormalizerOptions
): { key: string; isEmpty: boolean } {
  if (matchKeys.length === 0) {
    return { key: "", isEmpty: true };
  }
  const parts = matchKeys.map((k) => skNormalizeMatchValue(record[k], opts));
  const isEmpty = parts.every((p) => p === "");
  return {
    key: parts.join("\u0000"),
    isEmpty,
  };
}

export interface SkMatchRowsInput {
  rows: Array<Record<string, unknown>>;
  existingRecords: Array<Record<string, unknown>>;
  mapping: SkImportColumnMapping;
  writableFields: SkImportWritableField[];
  policy: SkImportMatchPolicy;
  canCreate: boolean;
  canUpdate: boolean;
  primaryKey?: string;
  headerRowOffset?: number;
  isAr?: boolean;
}

export function skMatchAndClassifyRows({
  rows,
  existingRecords,
  mapping,
  writableFields,
  policy,
  canCreate,
  canUpdate,
  primaryKey = "id",
  headerRowOffset = 1,
  isAr = true,
}: SkMatchRowsInput): SkImportPreviewSummary {
  const existingByKey = new Map<string, Array<Record<string, unknown>>>();
  if (policy.matchKeys.length > 0) {
    for (const rec of existingRecords) {
      const { key, isEmpty } = skBuildCompositeMatchKey(rec, policy.matchKeys, policy.normalizer);
      if (isEmpty) continue;
      const list = existingByKey.get(key) ?? [];
      list.push(rec);
      existingByKey.set(key, list);
    }
  }

  const fileKeyCounts = new Map<string, number>();
  const coercedRows = rows.map((rawRow, idx) => {
    const coerced = skCoerceAndValidateImportRow(rawRow, mapping, writableFields, isAr);
    const keySource: Record<string, unknown> = { ...coerced.values };
    for (const mk of policy.matchKeys) {
      if (keySource[mk] === undefined && mapping[mk]) {
        keySource[mk] = rawRow[mapping[mk]];
      }
    }
    const composite = skBuildCompositeMatchKey(keySource, policy.matchKeys, policy.normalizer);
    if (!composite.isEmpty) {
      fileKeyCounts.set(composite.key, (fileKeyCounts.get(composite.key) ?? 0) + 1);
    }
    return {
      rowNumber: headerRowOffset + idx + 1,
      rawRow,
      coerced,
      composite,
    };
  });

  const fieldLabelMap = new Map(
    writableFields.map((f) => [f.key, isAr ? f.label : f.labelEn ?? f.label])
  );
  const mappedWritableKeys = writableFields
    .filter((f) => Boolean(mapping[f.key]))
    .map((f) => f.key);

  const counts: Record<SkImportRowStatus, number> = {
    new: 0,
    update: 0,
    skip: 0,
    error: 0,
    conflict: 0,
  };

  const evaluated: SkImportEvaluatedRow[] = coercedRows.map(
    ({ rowNumber, rawRow, coerced, composite }) => {
      if (coerced.errors.length > 0) {
        counts.error += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          status: "error",
          diffs: [],
          errors: coerced.errors,
          reason: coerced.errors[0],
        };
      }

      const fileDuplicates = !composite.isEmpty ? fileKeyCounts.get(composite.key) ?? 0 : 0;
      if (fileDuplicates > 1) {
        const msg = isAr
          ? "مفتاح التطابق مكرر داخل الملف نفسه"
          : "Duplicate match key within uploaded file";
        counts.conflict += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          status: "conflict",
          diffs: [],
          errors: [],
          reason: msg,
        };
      }

      const serverMatches = !composite.isEmpty ? existingByKey.get(composite.key) ?? [] : [];
      if (serverMatches.length > 1) {
        const msg = isAr
          ? `تم العثور على ${serverMatches.length} سجلات متطابقة في الخادم (تعارض)`
          : `Matched ${serverMatches.length} records on server (conflict)`;
        counts.conflict += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          status: "conflict",
          diffs: [],
          errors: [],
          reason: msg,
        };
      }

      if (serverMatches.length === 1) {
        const matched = serverMatches[0];
        const matchedId = matched[primaryKey] as string | number | undefined;

        if (policy.onMatch === "skip") {
          counts.skip += 1;
          return {
            rowNumber,
            rawRow,
            coercedValues: coerced.values,
            status: "skip",
            matchedId,
            matchedRecord: matched,
            diffs: [],
            errors: [],
            reason: isAr ? "تم التخطي حسب السياسة" : "Skipped by match policy",
          };
        }

        if (policy.onMatch === "create") {
          if (!canCreate) {
            const msg = isAr ? "لا تملك صلاحية إنشاء سجلات" : "Missing create permission";
            counts.error += 1;
            return {
              rowNumber,
              rawRow,
              coercedValues: coerced.values,
              status: "error",
              diffs: [],
              errors: [msg],
              reason: msg,
            };
          }
          if (coerced.missingRequired.length > 0) {
            const names = coerced.missingRequired
              .map((k) => fieldLabelMap.get(k) ?? k)
              .join("، ");
            const msg = isAr
              ? `حقول مطلوبة فارغة: ${names}`
              : `Missing required fields: ${names}`;
            counts.error += 1;
            return {
              rowNumber,
              rawRow,
              coercedValues: coerced.values,
              status: "error",
              diffs: [],
              errors: [msg],
              reason: msg,
            };
          }
          counts.new += 1;
          return {
            rowNumber,
            rawRow,
            coercedValues: coerced.values,
            status: "new",
            diffs: [],
            errors: [],
          };
        }

        if (!canUpdate) {
          const msg = isAr ? "لا تملك صلاحية تعديل السجلات" : "Missing update permission";
          counts.error += 1;
          return {
            rowNumber,
            rawRow,
            coercedValues: coerced.values,
            status: "error",
            matchedId,
            matchedRecord: matched,
            diffs: [],
            errors: [msg],
            reason: msg,
          };
        }

        const updatePatch: Record<string, unknown> = {};
        const diffs: SkImportCellDiff[] = [];

        for (const fieldKey of mappedWritableKeys) {
          const hasValue = coerced.presentFields.has(fieldKey);
          if (!hasValue && policy.updateScope === "nonEmpty") {
            continue;
          }
          const nextVal = hasValue ? coerced.values[fieldKey] : null;
          const prevVal = matched[fieldKey];
          const prevNorm = prevVal === undefined || prevVal === null ? "" : String(prevVal);
          const nextNorm = nextVal === undefined || nextVal === null ? "" : String(nextVal);
          if (prevNorm !== nextNorm) {
            updatePatch[fieldKey] = nextVal;
            diffs.push({
              field: fieldKey,
              label: fieldLabelMap.get(fieldKey) ?? fieldKey,
              oldValue: prevVal,
              newValue: nextVal,
            });
          }
        }

        if (diffs.length === 0) {
          counts.skip += 1;
          return {
            rowNumber,
            rawRow,
            coercedValues: coerced.values,
            status: "skip",
            matchedId,
            matchedRecord: matched,
            diffs: [],
            errors: [],
            reason: isAr ? "القيم مطابقة دون تغيير" : "No changes detected",
          };
        }

        counts.update += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          updatePatch,
          status: "update",
          matchedId,
          matchedRecord: matched,
          diffs,
          errors: [],
        };
      }

      if (policy.onUnmatched === "skip") {
        counts.skip += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          status: "skip",
          diffs: [],
          errors: [],
          reason: isAr ? "سجل غير متطابق (تخطي)" : "Unmatched row (skipped)",
        };
      }

      if (!canCreate) {
        const msg = isAr ? "لا تملك صلاحية إنشاء سجلات" : "Missing create permission";
        counts.error += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          status: "error",
          diffs: [],
          errors: [msg],
          reason: msg,
        };
      }

      if (coerced.missingRequired.length > 0) {
        const names = coerced.missingRequired.map((k) => fieldLabelMap.get(k) ?? k).join("، ");
        const msg = isAr
          ? `حقول مطلوبة فارغة: ${names}`
          : `Missing required fields: ${names}`;
        counts.error += 1;
        return {
          rowNumber,
          rawRow,
          coercedValues: coerced.values,
          status: "error",
          diffs: [],
          errors: [msg],
          reason: msg,
        };
      }

      counts.new += 1;
      return {
        rowNumber,
        rawRow,
        coercedValues: coerced.values,
        status: "new",
        diffs: [],
        errors: [],
      };
    }
  );

  return {
    total: evaluated.length,
    counts,
    rows: evaluated,
  };
}
