/** Auto-maps spreadsheet headers to writable table fields ignoring case, spaces, and Arabic tashkeel. */
import type { SkImportColumnMapping, SkImportWritableField } from "./types";

const ARABIC_TASHKEEL_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function skNormalizeHeaderName(input: string): string {
  return input
    .replace(ARABIC_TASHKEEL_RE, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/[\s_\-./()[\]]+/g, "")
    .trim();
}

export function skAutoMapColumns(
  sourceHeaders: string[],
  writableFields: SkImportWritableField[]
): SkImportColumnMapping {
  const mapping: SkImportColumnMapping = {};
  const normalizedSources = sourceHeaders.map((raw) => ({
    raw,
    norm: skNormalizeHeaderName(raw),
  }));

  const usedHeaders = new Set<string>();

  for (const field of writableFields) {
    const candidates = [field.key, field.label, field.labelEn]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map(skNormalizeHeaderName)
      .filter(Boolean);

    let matched = normalizedSources.find(
      (s) => s.norm && !usedHeaders.has(s.raw) && candidates.includes(s.norm)
    );

    if (!matched) {
      matched = normalizedSources.find(
        (s) =>
          s.norm.length >= 2 &&
          !usedHeaders.has(s.raw) &&
          candidates.some((c) => c.length >= 2 && (s.norm.includes(c) || c.includes(s.norm)))
      );
    }

    if (matched) {
      mapping[field.key] = matched.raw;
      usedHeaders.add(matched.raw);
    } else {
      mapping[field.key] = "";
    }
  }

  return mapping;
}

export function skFindDuplicateMappedHeaders(mapping: SkImportColumnMapping): string[] {
  const counts = new Map<string, number>();
  for (const sourceHeader of Object.values(mapping)) {
    if (!sourceHeader) continue;
    counts.set(sourceHeader, (counts.get(sourceHeader) ?? 0) + 1);
  }
  const duplicates: string[] = [];
  for (const [header, count] of counts.entries()) {
    if (count > 1) duplicates.push(header);
  }
  return duplicates;
}

export function skGetUnmappedRequiredFields(
  mapping: SkImportColumnMapping,
  writableFields: SkImportWritableField[]
): SkImportWritableField[] {
  return writableFields.filter((f) => f.required && !mapping[f.key]);
}
