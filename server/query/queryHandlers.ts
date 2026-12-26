/** Reusable generic HTTP handlers for GET /api/query/:table and GET /api/suggest/:table. */
import type { Response } from "express";
import {
  UNIFIED_TABLE_NAME,
  canRolePerform,
  formatSuggestion,
  resolveTableName,
  type SuggestItem,
  type TableRole,
  type UnifiedTableGroup,
} from "../../shared/tableRegistry.ts";
import { db } from "../../src/db/index.ts";
import type { AuthRequest } from "../../src/middleware/auth.ts";
import {
  QueryValidationError,
  buildQuery,
  maskHiddenColumns,
} from "./buildQuery.ts";
import {
  getServerTableDef,
  listServerTableDefs,
} from "./serverTableRegistry.ts";

function parseFiltersJson(raw: unknown): unknown[] | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (typeof raw !== "string") {
    throw new QueryValidationError("Query parameter 'filters' must be a JSON array string");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new QueryValidationError("Query parameter 'filters' contains invalid JSON");
  }
  if (!Array.isArray(parsed)) {
    throw new QueryValidationError("Query parameter 'filters' must be a JSON array");
  }
  return parsed;
}

export function createGenericQueryHandlers(
  sendOk: (res: Response, data: unknown, meta?: Record<string, unknown>, status?: number) => void,
  sendErr: (res: Response, status: number, code: string, message: string, details?: Record<string, unknown>) => void,
  executor: typeof db = db,
) {
  const handleQuery = async (req: AuthRequest, res: Response) => {
    const user = req.effectiveUser;
    if (!user) return sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
    const role = user.role as TableRole;
    const rawTable = String(req.params.table ?? "");
    const canonical = resolveTableName(rawTable);

    let filters: unknown[] | undefined;
    try {
      filters = parseFiltersJson(req.query.filters);
    } catch (err) {
      if (err instanceof QueryValidationError) {
        return sendErr(res, err.status, err.code, err.message, err.details);
      }
      return sendErr(res, 400, "INVALID_QUERY", "Invalid filters parameter");
    }

    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const sort = typeof req.query.sort === "string" ? req.query.sort : undefined;
    const page = req.query.page !== undefined ? Number(req.query.page) : 1;
    const pageSize = req.query.pageSize !== undefined ? Number(req.query.pageSize) : 25;

    if (canonical === UNIFIED_TABLE_NAME) {
      const readableDefs = listServerTableDefs().filter((d) => canRolePerform(d, "read", role));
      if (readableDefs.length === 0) {
        return sendErr(res, 403, "FORBIDDEN", "No readable tables for this role");
      }
      try {
        const groups = await Promise.all(
          readableDefs.map(async (def): Promise<UnifiedTableGroup> => {
            const safeFilters = Array.isArray(filters)
              ? filters.filter((f) => {
                  const colKey = (f as { column?: string })?.column;
                  return Boolean(colKey && def.columns.some((c) => c.key === colKey && c.filterable));
                })
              : undefined;
            const resData = await buildQuery(def, { q, filters: safeFilters, page, pageSize }, executor);
            return {
              table: def.name,
              label: def.label,
              labelEn: def.labelEn,
              rows: maskHiddenColumns(def, resData.rows, role),
              total: resData.total,
            };
          }),
        );
        const total = groups.reduce((acc, g) => acc + g.total, 0);
        return sendOk(res, { groups, total }, { total, page, pageSize, table: UNIFIED_TABLE_NAME });
      } catch (err) {
        if (err instanceof QueryValidationError) {
          return sendErr(res, err.status, err.code, err.message, err.details);
        }
        console.error("Unified query error:", err);
        return sendErr(res, 500, "INTERNAL_ERROR", "Database query failed. Please try again later.");
      }
    }

    const tableDef = getServerTableDef(rawTable);
    if (!tableDef) {
      return sendErr(res, 404, "NOT_FOUND", `Unknown table "${rawTable}"`);
    }
    if (!canRolePerform(tableDef, "read", role)) {
      return sendErr(res, 403, "FORBIDDEN", `Role "${role}" cannot read "${tableDef.name}"`);
    }

    try {
      const result = await buildQuery(tableDef, { q, filters, sort, page, pageSize }, executor);
      const maskedRows = maskHiddenColumns(tableDef, result.rows, role);
      return sendOk(
        res,
        { rows: maskedRows, total: result.total },
        { total: result.total, page: result.page, pageSize: result.pageSize, table: tableDef.name },
      );
    } catch (err) {
      if (err instanceof QueryValidationError) {
        return sendErr(res, err.status, err.code, err.message, err.details);
      }
      console.error(`Query error on "${tableDef.name}":`, err);
      return sendErr(res, 500, "INTERNAL_ERROR", "Database query failed. Please try again later.");
    }
  };

  const handleSuggest = async (req: AuthRequest, res: Response) => {
    const user = req.effectiveUser;
    if (!user) return sendErr(res, 401, "UNAUTHORIZED", "Authentication required");
    const role = user.role as TableRole;
    const rawTable = String(req.params.table ?? "");
    const canonical = resolveTableName(rawTable);
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const reqLimit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;

    if (canonical === UNIFIED_TABLE_NAME) {
      const readableDefs = listServerTableDefs().filter((d) => canRolePerform(d, "read", role));
      if (readableDefs.length === 0) {
        return sendErr(res, 403, "FORBIDDEN", "No readable tables for this role");
      }
      try {
        const perTableLimit = Math.max(1, Math.min(10, Number.isFinite(reqLimit) ? Number(reqLimit) : 4));
        const chunks = await Promise.all(
          readableDefs.map(async (def): Promise<SuggestItem[]> => {
            const minChars = def.suggest.minChars ?? 1;
            if (q.length < minChars) return [];
            const resData = await buildQuery(def, { q, page: 1, pageSize: perTableLimit }, executor);
            const masked = maskHiddenColumns(def, resData.rows, role);
            return masked.map((row) => formatSuggestion(def, row, q));
          }),
        );
        const items = chunks.flat();
        return sendOk(res, items, { total: items.length, table: UNIFIED_TABLE_NAME });
      } catch (err) {
        if (err instanceof QueryValidationError) {
          return sendErr(res, err.status, err.code, err.message, err.details);
        }
        console.error("Unified suggest error:", err);
        return sendErr(res, 500, "INTERNAL_ERROR", "Database query failed. Please try again later.");
      }
    }

    const tableDef = getServerTableDef(rawTable);
    if (!tableDef) {
      return sendErr(res, 404, "NOT_FOUND", `Unknown table "${rawTable}"`);
    }
    if (!canRolePerform(tableDef, "read", role)) {
      return sendErr(res, 403, "FORBIDDEN", `Role "${role}" cannot read "${tableDef.name}"`);
    }

    const minChars = tableDef.suggest.minChars ?? 1;
    if (q.length < minChars) {
      return sendOk(res, [], { total: 0, table: tableDef.name });
    }
    const maxLimit = tableDef.suggest.limit ?? 6;
    const limit = Math.max(1, Math.min(20, Number.isFinite(reqLimit) ? Number(reqLimit) : maxLimit));

    try {
      const result = await buildQuery(tableDef, { q, page: 1, pageSize: limit }, executor);
      const masked = maskHiddenColumns(tableDef, result.rows, role);
      const items = masked.map((row) => formatSuggestion(tableDef, row, q));
      return sendOk(res, items, { total: items.length, table: tableDef.name });
    } catch (err) {
      if (err instanceof QueryValidationError) {
        return sendErr(res, err.status, err.code, err.message, err.details);
      }
      console.error(`Suggest error on "${tableDef.name}":`, err);
      return sendErr(res, 500, "INTERNAL_ERROR", "Database query failed. Please try again later.");
    }
  };

  return { handleQuery, handleSuggest };
}
