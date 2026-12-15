/** CSV (UTF-8 BOM) and XLSX export helpers. */
import * as XLSX from "xlsx";
import type { SkExportFormat, SkResponsiveColumn } from "../../core/types";

export interface SkExportFilePayload {
  filename: string;
  blob: Blob;
  mimeType: string;
}

function escapeCsvCell(val: unknown): string {
  const str = val === undefined || val === null ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function skBuildCsvBlob<TData extends Record<string, any>>(
  rows: TData[],
  columns: SkResponsiveColumn<TData>[]
): Blob {
  const headers = columns.map((c) => escapeCsvCell(c.header)).join(",");
  const lines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col.key])).join(",")
  );
  const content = `\uFEFF${[headers, ...lines].join("\r\n")}`;
  return new Blob([content], { type: "text/csv;charset=utf-8;" });
}

export function skBuildXlsxBlob<TData extends Record<string, any>>(
  rows: TData[],
  columns: SkResponsiveColumn<TData>[],
  sheetName = "Data"
): Blob {
  const records = rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const col of columns) {
      const val = row[col.key];
      out[col.header] = val === undefined || val === null ? "" : val;
    }
    return out;
  });

  const worksheet = XLSX.utils.json_to_sheet(records);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function defaultDownloadBlob({ filename, blob }: SkExportFilePayload): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function skExportRows<TData extends Record<string, any>>({
  format,
  rows,
  columns,
  filenameBase = "sk-table-export",
  onExportFile,
}: {
  format: SkExportFormat;
  rows: TData[];
  columns: SkResponsiveColumn<TData>[];
  filenameBase?: string;
  onExportFile?: (payload: SkExportFilePayload) => void | Promise<void>;
}): Promise<void> {
  const payload: SkExportFilePayload =
    format === "xlsx"
      ? {
          filename: `${filenameBase}.xlsx`,
          blob: skBuildXlsxBlob(rows, columns),
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }
      : {
          filename: `${filenameBase}.csv`,
          blob: skBuildCsvBlob(rows, columns),
          mimeType: "text/csv;charset=utf-8;",
        };

  if (onExportFile) {
    await onExportFile(payload);
  } else {
    defaultDownloadBlob(payload);
  }
}
