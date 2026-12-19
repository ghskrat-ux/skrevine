/** Independent spreadsheet import state-machine hook with memoized state and actions. */
import { useCallback, useMemo, useRef, useState } from "react";
import { useDataProvider, useInvalidate } from "@refinedev/core";
import { SK_NON_BULK_MEDIA_TYPES } from "../../media/types";
import { skGetAllowedContractOperatorsForField } from "../contract/skQueryValidator";
import { DEFAULT_SK_LIMITS, skIsFieldWritable } from "../contract/skResourceDefinition";
import type { SkFeatureResult, SkResourceDefinition, SkResponsiveColumn } from "../core/types";
import {
  skAutoMapColumns,
  skFindDuplicateMappedHeaders,
  skGetUnmappedRequiredFields,
} from "./skAutoMap";
import { skExtractImportOps, skRunImportBatches } from "./skImportBatch";
import { skBuildCompositeMatchKey, skMatchAndClassifyRows } from "./skMatchRows";
import {
  DEFAULT_MAX_IMPORT_FILE_BYTES,
  DEFAULT_MAX_IMPORT_ROWS,
  skExtractSpreadsheetSlice,
  skParseSpreadsheetFile,
} from "./skParseSpreadsheet";
import { skBuildRejectedRowsCsv } from "./skValidateImportRow";
import type {
  SkImportActions,
  SkImportColumnMapping,
  SkImportExecutionResult,
  SkImportMatchPolicy,
  SkImportPreviewSummary,
  SkImportState,
  SkImportStep,
  SkImportWritableField,
  SkSpreadsheetParseResult,
  SkUseImportOptions,
} from "./types";

const EMPTY_ROWS: Array<Record<string, unknown>> = [];

export function skResolveWritableFields<TData extends Record<string, unknown>>(
  columns: SkResponsiveColumn<TData>[],
  resourceDefinition?: SkResourceDefinition | null
): SkImportWritableField[] {
  const primaryKey = resourceDefinition?.primaryKey ?? "id";
  const sensitiveSet = new Set(resourceDefinition?.sensitiveFields ?? []);
  const colMap = new Map(columns.map((c) => [c.key, c]));
  const result: SkImportWritableField[] = [];
  const added = new Set<string>();

  for (const col of columns) {
    const key = col.key;
    if (key === primaryKey || key === "id") continue;
    const def = resourceDefinition?.fields[key];
    if (def) {
      if (!skIsFieldWritable(def)) continue;
      if (def.sensitive === true || sensitiveSet.has(key) || col.sensitive === true) continue;
      if (
        (SK_NON_BULK_MEDIA_TYPES as readonly string[]).includes(def.type) &&
        !def.allowTextUrlImport
      ) {
        continue;
      }
      result.push({
        key,
        label: def.label ?? col.header,
        labelEn: def.labelEn ?? col.header,
        type: def.type,
        required: Boolean(def.required),
        options: def.options,
        cellType: col.cellType,
      });
      added.add(key);
    } else if (!resourceDefinition) {
      if (key === "createdAt" || col.sensitive === true) continue;
      if (col.cellType && (SK_NON_BULK_MEDIA_TYPES as readonly string[]).includes(col.cellType)) {
        continue;
      }
      const inferredType =
        col.cellType === "boolean"
          ? "bool"
          : col.cellType === "number" || col.cellType === "currency"
          ? "decimal"
          : col.cellType === "date"
          ? "date"
          : "string";
      result.push({
        key,
        label: col.header,
        labelEn: col.header,
        type: inferredType,
        required: false,
        cellType: col.cellType,
      });
      added.add(key);
    }
  }

  if (resourceDefinition) {
    for (const def of Object.values(resourceDefinition.fields)) {
      if (added.has(def.name)) continue;
      if (def.name === primaryKey || def.name === "id") continue;
      if (!skIsFieldWritable(def)) continue;
      if (def.sensitive === true || sensitiveSet.has(def.name)) continue;
      if (
        (SK_NON_BULK_MEDIA_TYPES as readonly string[]).includes(def.type) &&
        !def.allowTextUrlImport
      ) {
        continue;
      }
      const col = colMap.get(def.name);
      result.push({
        key: def.name,
        label: def.label ?? col?.header ?? def.name,
        labelEn: def.labelEn ?? col?.header ?? def.name,
        type: def.type,
        required: Boolean(def.required),
        options: def.options,
        cellType: col?.cellType,
      });
      added.add(def.name);
    }
  }

  return result;
}

function buildDefaultMatchPolicy(
  writableFields: SkImportWritableField[],
  canCreate: boolean,
  canUpdate: boolean
): SkImportMatchPolicy {
  const preferredKey =
    writableFields.find((f) => f.required)?.key ?? writableFields[0]?.key ?? "";
  return {
    matchKeys: preferredKey ? [preferredKey] : [],
    normalizer: {
      ignoreCase: true,
      trimWhitespace: true,
      normalizeArabicDigits: true,
    },
    onMatch: canUpdate ? "update" : "skip",
    updateScope: "nonEmpty",
    onUnmatched: canCreate ? "create" : "skip",
  };
}

const DISABLED_POLICY: SkImportMatchPolicy = {
  matchKeys: [],
  normalizer: { ignoreCase: true, trimWhitespace: true, normalizeArabicDigits: true },
  onMatch: "skip",
  updateScope: "nonEmpty",
  onUnmatched: "skip",
};

const DISABLED_STATE: SkImportState = {
  isOpen: false,
  step: "upload",
  writableFields: [],
  canCreate: false,
  canUpdate: false,
  isParsing: false,
  parseError: null,
  parsed: null,
  mapping: {},
  duplicateHeaders: [],
  confirmedDuplicateHeaders: false,
  unmappedRequiredFields: [],
  matchPolicy: DISABLED_POLICY,
  isPreparingPreview: false,
  previewError: null,
  preview: null,
  isExecuting: false,
  execution: null,
};

const DISABLED_ACTIONS: SkImportActions = {
  open: () => {},
  close: () => {},
  reset: () => {},
  setStep: () => {},
  uploadFile: async () => {},
  selectSheet: async () => {},
  setHeaderRowIndex: async () => {},
  setFieldMapping: () => {},
  runAutoMap: () => {},
  clearMapping: () => {},
  setConfirmedDuplicateHeaders: () => {},
  setMatchPolicy: () => {},
  preparePreview: async () => false,
  executeImport: async () => {},
  cancelImport: () => {},
  retryFailedRows: async () => {},
  downloadRejectedCsv: () => {},
};

export function skUseImport<TData extends Record<string, unknown> = Record<string, unknown>>({
  enabled = true,
  canCreate = true,
  canUpdate = true,
  resource,
  resourceDefinition,
  columns,
  localRows = EMPTY_ROWS as TData[],
  apiUrl = "/api",
  getHeaders,
  maxFileSizeBytes = DEFAULT_MAX_IMPORT_FILE_BYTES,
  maxRows = DEFAULT_MAX_IMPORT_ROWS,
  chunkSize,
  isAr = true,
  onLocalImport,
  onCompleted,
}: SkUseImportOptions<TData>): SkFeatureResult<SkImportState, SkImportActions> {
  const dataProvider = useDataProvider();
  const invalidate = useInvalidate();

  const colsSig = JSON.stringify(
    columns.map((c) => [c.key, c.header, c.cellType, c.sensitive ?? false])
  );
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  const defSig = resourceDefinition ? JSON.stringify(resourceDefinition) : "";
  const defRef = useRef(resourceDefinition);
  defRef.current = resourceDefinition;

  const writableFields = useMemo(
    () => skResolveWritableFields(columnsRef.current, defRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colsSig, defSig]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<SkImportStep>("upload");
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<SkSpreadsheetParseResult | null>(null);
  const [mapping, setMapping] = useState<SkImportColumnMapping>({});
  const [confirmedDuplicateHeaders, setConfirmedDuplicateHeaders] = useState(false);
  const [matchPolicy, setMatchPolicy] = useState<SkImportMatchPolicy>(() =>
    buildDefaultMatchPolicy(writableFields, canCreate, canUpdate)
  );
  const [isPreparingPreview, setIsPreparingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [preview, setPreview] = useState<SkImportPreviewSummary | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [execution, setExecution] = useState<SkImportExecutionResult | null>(null);

  const fileRef = useRef<File | null>(null);
  const cancelRef = useRef(false);
  const localRowsRef = useRef(localRows);
  localRowsRef.current = localRows;
  const getHeadersRef = useRef(getHeaders);
  getHeadersRef.current = getHeaders;
  const onLocalImportRef = useRef(onLocalImport);
  onLocalImportRef.current = onLocalImport;
  const onCompletedRef = useRef(onCompleted);
  onCompletedRef.current = onCompleted;

  const duplicateHeaders = useMemo(() => skFindDuplicateMappedHeaders(mapping), [mapping]);
  const unmappedRequiredFields = useMemo(
    () => skGetUnmappedRequiredFields(mapping, writableFields),
    [mapping, writableFields]
  );

  const reset = useCallback(() => {
    cancelRef.current = false;
    fileRef.current = null;
    setStep("upload");
    setIsParsing(false);
    setParseError(null);
    setParsed(null);
    setMapping({});
    setConfirmedDuplicateHeaders(false);
    setMatchPolicy(buildDefaultMatchPolicy(writableFields, canCreate, canUpdate));
    setIsPreparingPreview(false);
    setPreviewError(null);
    setPreview(null);
    setIsExecuting(false);
    setExecution(null);
  }, [canCreate, canUpdate, writableFields]);

  const open = useCallback(() => {
    if (!enabled) return;
    reset();
    setIsOpen(true);
  }, [enabled, reset]);

  const close = useCallback(() => {
    cancelRef.current = true;
    setIsOpen(false);
  }, []);

  const applyParsedResult = useCallback(
    (result: SkSpreadsheetParseResult) => {
      setParsed(result);
      const auto = skAutoMapColumns(result.headers, writableFields);
      setMapping(auto);
      setConfirmedDuplicateHeaders(false);
      setPreview(null);
      setPreviewError(null);
      const defaultKey =
        writableFields.find((f) => f.required && auto[f.key])?.key ??
        writableFields.find((f) => Boolean(auto[f.key]))?.key ??
        writableFields[0]?.key ??
        "";
      setMatchPolicy((prev) => ({
        ...prev,
        matchKeys: defaultKey ? [defaultKey] : prev.matchKeys,
        onMatch: canUpdate ? prev.onMatch : prev.onMatch === "update" ? "skip" : prev.onMatch,
        onUnmatched: canCreate ? prev.onUnmatched : "skip",
      }));
    },
    [canCreate, canUpdate, writableFields]
  );

  const uploadFile = useCallback(
    async (file: File) => {
      if (!enabled) return;
      fileRef.current = file;
      setIsParsing(true);
      setParseError(null);
      try {
        const res = await skParseSpreadsheetFile(file, {
          headerRowIndex: 1,
          maxFileSizeBytes,
          maxRows,
        });
        applyParsedResult(res);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : "Failed to parse spreadsheet");
      } finally {
        setIsParsing(false);
      }
    },
    [applyParsedResult, enabled, maxFileSizeBytes, maxRows]
  );

  const selectSheet = useCallback(
    async (sheetName: string) => {
      if (!enabled || !fileRef.current) return;
      setIsParsing(true);
      setParseError(null);
      try {
        const res = await skParseSpreadsheetFile(fileRef.current, {
          sheetName,
          headerRowIndex: parsed?.headerRowIndex ?? 1,
          maxFileSizeBytes,
          maxRows,
        });
        applyParsedResult(res);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : "Failed to switch worksheet");
      } finally {
        setIsParsing(false);
      }
    },
    [applyParsedResult, enabled, maxFileSizeBytes, maxRows, parsed?.headerRowIndex]
  );

  const setHeaderRowIndex = useCallback(
    async (rowIndex: number) => {
      if (!enabled || !parsed) return;
      setIsParsing(true);
      setParseError(null);
      try {
        const res = await skExtractSpreadsheetSlice({
          rawMatrix: parsed.rawMatrix,
          sheetNames: parsed.sheetNames,
          activeSheet: parsed.activeSheet,
          fileName: parsed.fileName,
          fileSize: parsed.fileSize,
          headerRowIndex: rowIndex,
          maxRows,
        });
        applyParsedResult(res);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : "Failed to update header row");
      } finally {
        setIsParsing(false);
      }
    },
    [applyParsedResult, enabled, maxRows, parsed]
  );

  const setFieldMapping = useCallback((fieldKey: string, sourceHeader: string) => {
    setMapping((prev) => ({ ...prev, [fieldKey]: sourceHeader }));
    setConfirmedDuplicateHeaders(false);
    setPreview(null);
  }, []);

  const runAutoMap = useCallback(() => {
    if (!parsed) return;
    setMapping(skAutoMapColumns(parsed.headers, writableFields));
    setConfirmedDuplicateHeaders(false);
    setPreview(null);
  }, [parsed, writableFields]);

  const clearMapping = useCallback(() => {
    const cleared: SkImportColumnMapping = {};
    for (const f of writableFields) cleared[f.key] = "";
    setMapping(cleared);
    setConfirmedDuplicateHeaders(false);
    setPreview(null);
  }, [writableFields]);

  const fetchServerRecordsForMatch = useCallback(
    async (
      rows: Array<Record<string, unknown>>,
      policy: SkImportMatchPolicy
    ): Promise<Array<Record<string, unknown>>> => {
      if (!resource) return localRowsRef.current;
      const dp = dataProvider();
      const maxPerPage = defRef.current?.limits?.maxPerPage ?? DEFAULT_SK_LIMITS.maxPerPage;
      const singleKey = policy.matchKeys.length === 1 ? policy.matchKeys[0] : null;
      const fieldDef = singleKey ? defRef.current?.fields[singleKey] : undefined;
      const allowedOps = fieldDef ? skGetAllowedContractOperatorsForField(fieldDef) : [];
      const exactInSupported =
        Boolean(singleKey) &&
        allowedOps.includes("in") &&
        !policy.normalizer.ignoreCase &&
        !policy.normalizer.normalizeArabicDigits &&
        Boolean(singleKey && mapping[singleKey]);

      if (exactInSupported && singleKey) {
        const sourceCol = mapping[singleKey];
        const uniqueVals = Array.from(
          new Set(
            rows
              .map((r) => skBuildCompositeMatchKey({ [singleKey]: r[sourceCol] }, [singleKey], policy.normalizer))
              .filter((k) => !k.isEmpty)
              .map((k) => k.key)
          )
        );
        const out: Array<Record<string, unknown>> = [];
        for (let i = 0; i < uniqueVals.length; i += 50) {
          const slice = uniqueVals.slice(i, i + 50);
          const resp = await dp.getList<TData>({
            resource,
            pagination: { currentPage: 1, pageSize: Math.min(maxPerPage, 200), mode: "server" },
            filters: [{ field: singleKey, operator: "in", value: slice }],
            meta: { includeTotal: false, resourceDefinition: defRef.current ?? undefined },
          });
          out.push(...(Array.isArray(resp.data) ? resp.data : []));
        }
        return out;
      }

      const allRecords: Array<Record<string, unknown>> = [];
      let cursor: string | undefined;
      let page = 1;
      const SAFETY_CAP = 10000;

      while (allRecords.length < SAFETY_CAP) {
        const resp = await dp.getList<TData>({
          resource,
          pagination: { currentPage: page, pageSize: Math.min(maxPerPage, 200), mode: "server" },
          meta: { cursor, includeTotal: false, resourceDefinition: defRef.current ?? undefined },
        });
        const chunk = Array.isArray(resp.data) ? resp.data : [];
        allRecords.push(...chunk);
        const metaObj = (resp as unknown as { meta?: { next?: string | null } }).meta;
        if (!metaObj?.next || chunk.length === 0) break;
        cursor = metaObj.next;
        page += 1;
      }
      return allRecords;
    },
    [dataProvider, mapping, resource]
  );

  const preparePreview = useCallback(async (): Promise<boolean> => {
    if (!enabled || !parsed) return false;
    setIsPreparingPreview(true);
    setPreviewError(null);
    try {
      const existingRecords = await fetchServerRecordsForMatch(parsed.rows, matchPolicy);
      const summary = skMatchAndClassifyRows({
        rows: parsed.rows,
        existingRecords,
        mapping,
        writableFields,
        policy: matchPolicy,
        canCreate,
        canUpdate,
        primaryKey: defRef.current?.primaryKey ?? "id",
        headerRowOffset: parsed.headerRowIndex,
        isAr,
      });
      setPreview(summary);
      return true;
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Failed to match records");
      return false;
    } finally {
      setIsPreparingPreview(false);
    }
  }, [
    canCreate,
    canUpdate,
    enabled,
    fetchServerRecordsForMatch,
    isAr,
    mapping,
    matchPolicy,
    parsed,
    writableFields,
  ]);

  const executeOpsList = useCallback(
    async (ops: ReturnType<typeof skExtractImportOps>) => {
      cancelRef.current = false;
      setIsExecuting(true);
      setStep("result");

      if (!resource) {
        const creates = ops.filter((o) => o.op === "create").map((o) => o.payload);
        const updates = ops
          .filter((o) => o.op === "update" && o.id !== undefined)
          .map((o) => ({ id: o.id as string | number, patch: o.payload }));
        onLocalImportRef.current?.(creates, updates);
        setExecution({
          totalOps: ops.length,
          processedOps: ops.length,
          appliedCount: ops.length,
          ignoredCount: 0,
          rejectedCount: 0,
          cancelled: false,
          retryAfterSeconds: 0,
          fatalError: null,
          items: ops.map((o) => ({
            rowNumber: o.rowNumber,
            op: o.op,
            id: o.id,
            status: "applied",
            payload: o.payload,
          })),
        });
        setIsExecuting(false);
        onCompletedRef.current?.();
        return;
      }

      const finalResult = await skRunImportBatches({
        apiUrl,
        resource,
        ops,
        resourceDefinition: defRef.current,
        chunkSize,
        getHeaders: () => getHeadersRef.current?.() ?? {},
        shouldCancel: () => cancelRef.current,
        onProgress: (snap) => setExecution(snap),
      });

      setExecution(finalResult);
      setIsExecuting(false);
      if (finalResult.appliedCount > 0) {
        await invalidate({ resource, invalidates: ["list"] });
        onCompletedRef.current?.();
      }
    },
    [apiUrl, chunkSize, invalidate, resource]
  );

  const executeImport = useCallback(async () => {
    if (!enabled || !preview || isExecuting) return;
    const ops = skExtractImportOps(preview.rows);
    await executeOpsList(ops);
  }, [enabled, executeOpsList, isExecuting, preview]);

  const cancelImport = useCallback(() => {
    cancelRef.current = true;
  }, []);

  const retryFailedRows = useCallback(async () => {
    if (!enabled || !execution || isExecuting) return;
    const failedOps = execution.items
      .filter((item) => item.status === "rejected")
      .map((item) => ({
        rowNumber: item.rowNumber,
        op: item.op,
        id: item.op === "update" ? item.id : undefined,
        payload: item.payload,
      }));
    if (failedOps.length === 0) return;
    await executeOpsList(failedOps);
  }, [enabled, executeOpsList, execution, isExecuting]);

  const downloadRejectedCsv = useCallback(() => {
    if (!preview || !parsed) return;
    const csv = skBuildRejectedRowsCsv(preview.rows, parsed.headers, isAr);
    if (typeof document === "undefined" || typeof URL === "undefined") return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `rejected-${parsed.fileName.replace(/\.[^.]+$/, "")}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, [isAr, parsed, preview]);

  const state = useMemo<SkImportState>(
    () =>
      enabled
        ? {
            isOpen,
            step,
            writableFields,
            canCreate,
            canUpdate,
            isParsing,
            parseError,
            parsed,
            mapping,
            duplicateHeaders,
            confirmedDuplicateHeaders,
            unmappedRequiredFields,
            matchPolicy,
            isPreparingPreview,
            previewError,
            preview,
            isExecuting,
            execution,
          }
        : DISABLED_STATE,
    [
      canCreate,
      canUpdate,
      confirmedDuplicateHeaders,
      duplicateHeaders,
      enabled,
      execution,
      isExecuting,
      isOpen,
      isParsing,
      isPreparingPreview,
      mapping,
      matchPolicy,
      parseError,
      parsed,
      preview,
      previewError,
      step,
      unmappedRequiredFields,
      writableFields,
    ]
  );

  const actions = useMemo<SkImportActions>(
    () =>
      enabled
        ? {
            open,
            close,
            reset,
            setStep,
            uploadFile,
            selectSheet,
            setHeaderRowIndex,
            setFieldMapping,
            runAutoMap,
            clearMapping,
            setConfirmedDuplicateHeaders,
            setMatchPolicy,
            preparePreview,
            executeImport,
            cancelImport,
            retryFailedRows,
            downloadRejectedCsv,
          }
        : DISABLED_ACTIONS,
    [
      cancelImport,
      clearMapping,
      close,
      downloadRejectedCsv,
      enabled,
      executeImport,
      open,
      preparePreview,
      reset,
      retryFailedRows,
      runAutoMap,
      selectSheet,
      setFieldMapping,
      setHeaderRowIndex,
      uploadFile,
    ]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
