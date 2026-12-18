/** Independent cursor-paginated export hook with progress, cancel, maxRows cap, and 429 handling. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDataProvider, type CrudFilter, type CrudSort } from "@refinedev/core";
import type {
  SkExportFormat,
  SkFeatureResult,
  SkResourceDefinition,
  SkResponsiveColumn,
} from "../../core/types";
import { skGetRetryAfterSeconds } from "../../contract/skEnvelope";
import { skExportRows, type SkExportFilePayload } from "./skExport";

export interface SkUseExportOptions<TData extends Record<string, any> = Record<string, any>> {
  enabled?: boolean;
  formats?: SkExportFormat[];
  resource?: string;
  resourceDefinition?: SkResourceDefinition | null;
  columns: SkResponsiveColumn<TData>[];
  localRows?: TData[];
  filters?: CrudFilter[];
  sorters?: CrudSort[];
  maxRows?: number;
  filenameBase?: string;
  onExportFile?: (payload: SkExportFilePayload) => void | Promise<void>;
}

export interface SkExportState {
  formats: SkExportFormat[];
  isExporting: boolean;
  exportedRows: number;
  maxRows: number;
  error: string | null;
  retryAfterSeconds: number;
}

export interface SkExportActions<TData extends Record<string, any> = Record<string, any>> {
  startExport: (format: SkExportFormat, overrideRows?: TData[]) => Promise<void>;
  cancelExport: () => void;
}

const DEFAULT_EXPORT_FORMATS: SkExportFormat[] = ["csv", "xlsx"];

export function skUseExport<TData extends Record<string, any> = Record<string, any>>({
  enabled = true,
  formats = DEFAULT_EXPORT_FORMATS,
  resource,
  resourceDefinition,
  columns,
  localRows,
  filters,
  sorters,
  maxRows = 5000,
  filenameBase = "sk-table-export",
  onExportFile,
}: SkUseExportOptions<TData>): SkFeatureResult<SkExportState, SkExportActions<TData>> {
  const dataProvider = useDataProvider();
  const [isExporting, setIsExporting] = useState(false);
  const [exportedRows, setExportedRows] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!enabled || retryAfterSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRetryAfterSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, retryAfterSeconds]);

  const cancelExport = useCallback(() => {
    cancelledRef.current = true;
    setIsExporting(false);
  }, []);

  const startExport = useCallback(
    async (format: SkExportFormat, overrideRows?: TData[]) => {
      if (!enabled || isExporting || retryAfterSeconds > 0) return;

      cancelledRef.current = false;
      setIsExporting(true);
      setExportedRows(0);
      setError(null);

      try {
        let rowsToExport: TData[] = [];

        if (overrideRows) {
          rowsToExport = overrideRows.slice(0, maxRows);
          setExportedRows(rowsToExport.length);
        } else if (!resource) {
          rowsToExport = (localRows ?? []).slice(0, maxRows);
          setExportedRows(rowsToExport.length);
        } else {
          const dp = dataProvider();
          let cursor: string | undefined;
          let page = 1;

          while (!cancelledRef.current && rowsToExport.length < maxRows) {
            const resp = await dp.getList<TData>({
              resource,
              pagination: { currentPage: page, pageSize: 200, mode: "server" },
              filters,
              sorters,
              meta: {
                cursor,
                includeTotal: false,
                resourceDefinition,
              },
            });

            if (cancelledRef.current) break;

            const chunk = Array.isArray(resp.data) ? resp.data : [];
            const remaining = maxRows - rowsToExport.length;
            rowsToExport.push(...chunk.slice(0, remaining));
            setExportedRows(rowsToExport.length);

            const metaObj = (resp as unknown as { meta?: { next?: string | null } }).meta;
            const nextCursor = metaObj?.next ?? null;
            if (!nextCursor || chunk.length === 0 || rowsToExport.length >= maxRows) {
              break;
            }
            cursor = nextCursor;
            page += 1;
          }
        }

        if (cancelledRef.current) return;

        await skExportRows({
          format,
          rows: rowsToExport,
          columns,
          filenameBase,
          onExportFile,
        });
      } catch (err) {
        const retrySec = skGetRetryAfterSeconds(err);
        if (retrySec) {
          setRetryAfterSeconds(retrySec);
        }
        setError(err instanceof Error ? err.message : "Export failed");
      } finally {
        setIsExporting(false);
      }
    },
    [
      columns,
      dataProvider,
      enabled,
      filenameBase,
      filters,
      isExporting,
      localRows,
      maxRows,
      onExportFile,
      resource,
      resourceDefinition,
      retryAfterSeconds,
      sorters,
    ]
  );

  const state = useMemo<SkExportState>(
    () =>
      enabled
        ? {
            formats,
            isExporting,
            exportedRows,
            maxRows,
            error,
            retryAfterSeconds,
          }
        : {
            formats: [],
            isExporting: false,
            exportedRows: 0,
            maxRows,
            error: null,
            retryAfterSeconds: 0,
          },
    [enabled, error, exportedRows, formats, isExporting, maxRows, retryAfterSeconds]
  );

  const actions = useMemo<SkExportActions<TData>>(
    () =>
      enabled
        ? { startExport, cancelExport }
        : {
            startExport: async () => {},
            cancelExport: () => {},
          },
    [cancelExport, enabled, startExport]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
