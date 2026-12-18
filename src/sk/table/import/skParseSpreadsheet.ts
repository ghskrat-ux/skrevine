/** Dynamic SheetJS spreadsheet parser (.xlsx/.xls/.csv) with limits and non-blocking row chunking. */
import type { SkSpreadsheetParseOptions, SkSpreadsheetParseResult } from "./types";

export const DEFAULT_MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const DEFAULT_MAX_IMPORT_ROWS = 5000;
const ALLOWED_EXTENSIONS = [".xlsx", ".xls", ".csv"];

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function makeUniqueHeaders(rawRow: unknown[]): string[] {
  const seen = new Map<string, number>();
  return rawRow.map((cell, idx) => {
    const base = String(cell ?? "").trim() || `Column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });
}

function isRowEmpty(cells: unknown[]): boolean {
  return cells.every((c) => c === undefined || c === null || String(c).trim() === "");
}

export function skValidateImportFile(
  file: Pick<File, "name" | "size">,
  maxFileSizeBytes = DEFAULT_MAX_IMPORT_FILE_BYTES
): void {
  const lower = file.name.toLowerCase();
  const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!validExt) {
    throw new Error("Unsupported file type. Please upload .xlsx, .xls, or .csv");
  }
  if (file.size > maxFileSizeBytes) {
    const maxMb = Math.round((maxFileSizeBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`File exceeds maximum allowed size (${maxMb} MB)`);
  }
}

export async function skParseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  fileSize: number,
  options: SkSpreadsheetParseOptions = {}
): Promise<SkSpreadsheetParseResult> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheetNames = workbook.SheetNames ?? [];
  if (sheetNames.length === 0) {
    throw new Error("Workbook has no worksheets");
  }

  const activeSheet =
    options.sheetName && sheetNames.includes(options.sheetName)
      ? options.sheetName
      : sheetNames[0];

  const sheet = workbook.Sheets[activeSheet];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  return skExtractSpreadsheetSlice({
    rawMatrix,
    sheetNames,
    activeSheet,
    fileName,
    fileSize,
    headerRowIndex: options.headerRowIndex ?? 1,
    maxRows: options.maxRows ?? DEFAULT_MAX_IMPORT_ROWS,
  });
}

export async function skExtractSpreadsheetSlice(params: {
  rawMatrix: unknown[][];
  sheetNames: string[];
  activeSheet: string;
  fileName: string;
  fileSize: number;
  headerRowIndex: number;
  maxRows: number;
}): Promise<SkSpreadsheetParseResult> {
  const { rawMatrix, sheetNames, activeSheet, fileName, fileSize, maxRows } = params;
  const headerIdx = Math.max(1, Math.floor(params.headerRowIndex));
  const zeroHeaderIdx = headerIdx - 1;

  if (rawMatrix.length <= zeroHeaderIdx) {
    return {
      fileName,
      fileSize,
      sheetNames,
      activeSheet,
      headerRowIndex: headerIdx,
      headers: [],
      rows: [],
      sampleRowsByColumn: {},
      rawMatrix,
      totalRows: 0,
    };
  }

  const headerCells = rawMatrix[zeroHeaderIdx] ?? [];
  const headers = makeUniqueHeaders(headerCells);
  const dataSlices = rawMatrix.slice(zeroHeaderIdx + 1).filter((r) => !isRowEmpty(r));

  if (dataSlices.length > maxRows) {
    throw new Error(`Spreadsheet has ${dataSlices.length} rows, exceeding limit of ${maxRows} rows`);
  }

  const rows: Array<Record<string, unknown>> = [];
  const sampleRowsByColumn: Record<string, string[]> = {};
  for (const h of headers) {
    sampleRowsByColumn[h] = [];
  }

  for (let i = 0; i < dataSlices.length; i += 1) {
    const rowCells = dataSlices[i];
    const obj: Record<string, unknown> = {};
    for (let colIdx = 0; colIdx < headers.length; colIdx += 1) {
      const h = headers[colIdx];
      const val = rowCells[colIdx] ?? "";
      obj[h] = val;
      if (
        sampleRowsByColumn[h].length < 3 &&
        val !== undefined &&
        val !== null &&
        String(val).trim() !== ""
      ) {
        sampleRowsByColumn[h].push(val instanceof Date ? val.toISOString().slice(0, 10) : String(val));
      }
    }
    rows.push(obj);

    if (i > 0 && i % 300 === 0) {
      await yieldToMainThread();
    }
  }

  return {
    fileName,
    fileSize,
    sheetNames,
    activeSheet,
    headerRowIndex: headerIdx,
    headers,
    rows,
    sampleRowsByColumn,
    rawMatrix,
    totalRows: rows.length,
  };
}

export async function skParseSpreadsheetFile(
  file: File,
  options: SkSpreadsheetParseOptions = {}
): Promise<SkSpreadsheetParseResult> {
  skValidateImportFile(file, options.maxFileSizeBytes ?? DEFAULT_MAX_IMPORT_FILE_BYTES);
  const buffer = await file.arrayBuffer();
  return skParseSpreadsheetBuffer(buffer, file.name, file.size, options);
}
