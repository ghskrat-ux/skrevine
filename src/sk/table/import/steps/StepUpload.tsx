/** Import Step 1: Spreadsheet upload, worksheet selection, and header row index picker. */
import React, { useRef, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { FileSpreadsheet, Upload } from "lucide-react";
import type { SkSpreadsheetParseResult } from "../types";

export interface StepUploadProps {
  parsed: SkSpreadsheetParseResult | null;
  isParsing: boolean;
  parseError: string | null;
  onUploadFile: (file: File) => void;
  onSelectSheet: (sheetName: string) => void;
  onHeaderRowChange: (rowIndex: number) => void;
  isAr?: boolean;
}

export const StepUpload: React.FC<StepUploadProps> = ({
  parsed,
  isParsing,
  parseError,
  onUploadFile,
  onSelectSheet,
  onHeaderRowChange,
  isAr = true,
}) => {
  const t = useTranslate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onUploadFile(file);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
          dragging ? "border-sky-500 bg-sky-50/70" : "border-slate-300 bg-slate-50/60"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <Upload className="w-7 h-7 mx-auto text-slate-400 mb-2" />
        <p className="sk-text-xs text-slate-700 font-medium mb-3">
          {t("sk.import.dropHint", undefined, isAr ? "اختر أو اسحب ملف Excel أو CSV (.xlsx, .xls, .csv)" : "Choose or drop an Excel/CSV file (.xlsx, .xls, .csv)")}
        </p>
        <button
          type="button"
          disabled={isParsing}
          onClick={() => inputRef.current?.click()}
          className="px-3 py-1.5 sk-text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isParsing
            ? t("sk.import.parsing", undefined, isAr ? "جارٍ قراءة الملف..." : "Reading spreadsheet...")
            : t("sk.import.browse", undefined, isAr ? "اختيار ملف" : "Browse File")}
        </button>
      </div>

      {parseError && (
        <div className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 sk-text-xs text-rose-700">
          {parseError}
        </div>
      )}

      {parsed && (
        <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 sk-text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-800 min-w-0">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{parsed.fileName}</span>
            </div>
            <span className="sk-text-xs font-mono text-slate-600">
              {t(
                "sk.import.fileSummary",
                { rows: parsed.totalRows, cols: parsed.headers.length },
                isAr
                  ? `${parsed.totalRows} صف، ${parsed.headers.length} عمود`
                  : `${parsed.totalRows} rows, ${parsed.headers.length} columns`
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {parsed.sheetNames.length > 0 && (
              <div className="space-y-1">
                <label className="block sk-text-xs font-semibold text-slate-700">
                  {t("sk.import.sheetLabel", undefined, isAr ? "ورقة العمل" : "Worksheet")}
                </label>
                <select
                  value={parsed.activeSheet}
                  onChange={(e) => onSelectSheet(e.target.value)}
                  className="w-full px-2.5 py-1.5 sk-text-xs border border-slate-200 rounded-md bg-white"
                >
                  {parsed.sheetNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="block sk-text-xs font-semibold text-slate-700">
                {t("sk.import.headerRowLabel", undefined, isAr ? "صف العناوين (يبدأ من 1)" : "Header Row (1-based)")}
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, parsed.rawMatrix.length)}
                value={parsed.headerRowIndex}
                onChange={(e) => onHeaderRowChange(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 sk-text-xs border border-slate-200 rounded-md bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
