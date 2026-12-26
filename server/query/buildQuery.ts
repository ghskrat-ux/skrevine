/** Generic Drizzle query builder with Zod validation, column/operator whitelisting, and Arabic normalization. */
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  notInArray,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import { z } from "zod";
import {
  ALLOWED_OPERATORS_BY_TYPE,
  ARABIC_TRANSLATE_FROM,
  ARABIC_TRANSLATE_TO,
  normalizeArabicText,
  type FilterOperator,
  type QueryFilter,
  type TableColumnDef,
  type TableDefinition,
  type TableRole,
} from "../../shared/tableRegistry.ts";
import { db } from "../../src/db/index.ts";
import type { ServerTableDef } from "./serverTableRegistry.ts";

/** Literal UTF-8 character class sent as a bound parameter to PostgreSQL regexp_replace. */
const PG_TASHKEEL_CLASS = "[\u064B-\u065F\u0670\u0640]";

export const MAX_PAGE_SIZE = 200;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_FILTERS = 20;
export const MAX_QUERY_LENGTH = 200;

export class QueryValidationError extends Error {
  status = 400;
  code = "INVALID_QUERY";
  details?: Record<string, unknown>;

  constructor(message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "QueryValidationError";
    this.details = details;
  }
}

const rawFilterSchema = z.object({
  column: z.string().min(1),
  op: z.string().min(1),
  value: z.unknown(),
});

const rawParamsSchema = z.object({
  q: z.string().max(MAX_QUERY_LENGTH).optional(),
  filters: z.array(rawFilterSchema).max(MAX_FILTERS).optional(),
  sort: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export interface ValidatedQueryPlan {
  where?: SQL;
  orderBy: SQL[];
  limit: number;
  offset: number;
  page: number;
  pageSize: number;
  normalizedQ: string;
  filters: QueryFilter[];
  sortSpecs: Array<{ column: string; dir: "asc" | "desc" }>;
}

export interface BuildQueryResult<T = Record<string, any>> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function sqlNormalizedCol(col: AnyColumn): SQL<string> {
  return sql<string>`translate(lower(regexp_replace(COALESCE(${col}::text, ''), ${PG_TASHKEEL_CLASS}, '', 'g')), ${ARABIC_TRANSLATE_FROM}, ${ARABIC_TRANSLATE_TO})`;
}

const isoDateSchema = z
  .string()
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(v) && !Number.isNaN(Date.parse(v)), {
    message: "Expected valid ISO date (YYYY-MM-DD)",
  });

function parseFiniteNumber(raw: unknown, colKey: string): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) {
    throw new QueryValidationError(`Invalid numeric value for column "${colKey}"`, { column: colKey });
  }
  return n;
}

function parseBool(raw: unknown, colKey: string): boolean {
  if (typeof raw === "boolean") return raw;
  if (raw === "true" || raw === "1" || raw === 1) return true;
  if (raw === "false" || raw === "0" || raw === 0) return false;
  throw new QueryValidationError(`Invalid boolean value for column "${colKey}"`, { column: colKey });
}

function parseSetValues(raw: unknown, colDef: TableColumnDef): Array<string | number> {
  const arr = Array.isArray(raw) ? raw : raw !== undefined && raw !== null && String(raw) !== "" ? [raw] : [];
  if (arr.length === 0) {
    throw new QueryValidationError(`Filter "${colDef.key}" requires a non-empty array`, { column: colDef.key });
  }
  if (colDef.type === "enum") {
    const allowed = new Set((colDef.enumValues ?? []).map((o) => o.value));
    return arr.map((item) => {
      const s = String(item);
      if (allowed.size > 0 && !allowed.has(s)) {
        throw new QueryValidationError(`Invalid enum value "${s}" for column "${colDef.key}"`, {
          column: colDef.key,
          value: s,
        });
      }
      return s;
    });
  }
  // relation column: support numeric IDs or string keys cleanly
  return arr.map((item) => {
    if (typeof item === "number" && Number.isFinite(item)) return item;
    const s = String(item).trim();
    if (/^\d+$/.test(s)) return Number(s);
    if (!s) {
      throw new QueryValidationError(`Invalid relation value for column "${colDef.key}"`, { column: colDef.key });
    }
    return s;
  });
}

function buildFilterCondition(colDef: TableColumnDef, col: AnyColumn, op: FilterOperator, rawValue: unknown): SQL {
  if (colDef.type === "text") {
    const textVal = z.string().parse(rawValue);
    const norm = escapeLikePattern(normalizeArabicText(textVal));
    const expr = sqlNormalizedCol(col);
    if (op === "contains") return sql`${expr} ILIKE ${`%${norm}%`} ESCAPE '\\'`;
    if (op === "startsWith") return sql`${expr} ILIKE ${`${norm}%`} ESCAPE '\\'`;
    if (op === "equals") return sql`${expr} = ${normalizeArabicText(textVal)}`;
  }

  if (colDef.type === "number" || colDef.type === "currency") {
    if (op === "between") {
      if (!Array.isArray(rawValue) || rawValue.length !== 2) {
        throw new QueryValidationError(`Operator "between" on "${colDef.key}" requires a [min, max] tuple`, {
          column: colDef.key,
        });
      }
      const minVal = parseFiniteNumber(rawValue[0], colDef.key);
      const maxVal = parseFiniteNumber(rawValue[1], colDef.key);
      return and(gte(col, minVal), lte(col, maxVal))!;
    }
    const numVal = parseFiniteNumber(rawValue, colDef.key);
    if (op === "eq") return eq(col, numVal);
    if (op === "gte") return gte(col, numVal);
    if (op === "lte") return lte(col, numVal);
  }

  if (colDef.type === "date") {
    if (op === "between") {
      if (!Array.isArray(rawValue) || rawValue.length !== 2) {
        throw new QueryValidationError(`Operator "between" on "${colDef.key}" requires a [start, end] tuple`, {
          column: colDef.key,
        });
      }
      const start = isoDateSchema.safeParse(rawValue[0]);
      const end = isoDateSchema.safeParse(rawValue[1]);
      if (!start.success || !end.success) {
        throw new QueryValidationError(`Invalid date range for column "${colDef.key}"`, { column: colDef.key });
      }
      return and(gte(col, start.data), lte(col, end.data))!;
    }
    const parsed = isoDateSchema.safeParse(rawValue);
    if (!parsed.success) {
      throw new QueryValidationError(`Invalid date value for column "${colDef.key}"`, { column: colDef.key });
    }
    if (op === "eq") return eq(col, parsed.data);
    if (op === "gte") return gte(col, parsed.data);
    if (op === "lte") return lte(col, parsed.data);
  }

  if (colDef.type === "enum" || colDef.type === "relation") {
    const vals = parseSetValues(rawValue, colDef);
    if (op === "in") return inArray(col, vals);
    if (op === "notIn") return notInArray(col, vals);
  }

  if (colDef.type === "boolean" && op === "is") {
    return eq(col, parseBool(rawValue, colDef.key));
  }

  throw new QueryValidationError(`Operator "${op}" is not supported for column "${colDef.key}" (${colDef.type})`, {
    column: colDef.key,
    op,
  });
}

/** Validates query inputs against TableDefinition whitelist and builds Drizzle conditions/sort/pagination. */
export function buildQueryPlan(
  tableDef: ServerTableDef,
  rawParams: Record<string, unknown> = {},
): ValidatedQueryPlan {
  const parsed = rawParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    throw new QueryValidationError("Invalid query parameters", {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }

  const { q, filters: rawFilters = [], sort, page, pageSize } = parsed.data;
  const drizzleCols = getTableColumns(tableDef.drizzleTable) as Record<string, AnyColumn>;
  const colMap = new Map<string, TableColumnDef>(tableDef.columns.map((c) => [c.key, c]));

  const conditions: SQL[] = [];
  const normalizedQ = q ? normalizeArabicText(q) : "";

  if (normalizedQ) {
    const pattern = `%${escapeLikePattern(normalizedQ)}%`;
    const searchConds: SQL[] = [];
    for (const colDef of tableDef.columns) {
      if (!colDef.searchable) continue;
      const col = drizzleCols[colDef.key];
      if (!col) continue;
      searchConds.push(sql`${sqlNormalizedCol(col)} ILIKE ${pattern} ESCAPE '\\'`);
    }
    if (searchConds.length > 0) {
      conditions.push(or(...searchConds)!);
    }
  }

  const validatedFilters: QueryFilter[] = [];
  for (const rf of rawFilters) {
    const colDef = colMap.get(rf.column);
    if (!colDef) {
      throw new QueryValidationError(`Unknown column "${rf.column}" for table "${tableDef.name}"`, {
        column: rf.column,
      });
    }
    if (!colDef.filterable) {
      throw new QueryValidationError(`Column "${rf.column}" is not filterable on table "${tableDef.name}"`, {
        column: rf.column,
      });
    }
    const allowedOps = ALLOWED_OPERATORS_BY_TYPE[colDef.type];
    if (!allowedOps.includes(rf.op as FilterOperator)) {
      throw new QueryValidationError(
        `Operator "${rf.op}" is not allowed for column "${rf.column}" (type "${colDef.type}")`,
        { column: rf.column, op: rf.op, allowedOps },
      );
    }
    const col = drizzleCols[rf.column];
    if (!col) {
      throw new QueryValidationError(`Column "${rf.column}" is missing in schema for "${tableDef.name}"`, {
        column: rf.column,
      });
    }

    let cond: SQL;
    try {
      cond = buildFilterCondition(colDef, col, rf.op as FilterOperator, rf.value);
    } catch (err) {
      if (err instanceof QueryValidationError) throw err;
      throw new QueryValidationError(`Invalid value for column "${rf.column}"`, { column: rf.column });
    }
    conditions.push(cond);
    validatedFilters.push({ column: rf.column, op: rf.op as FilterOperator, value: rf.value });
  }

  const orderBy: SQL[] = [];
  const sortSpecs: Array<{ column: string; dir: "asc" | "desc" }> = [];
  if (sort && sort.trim()) {
    const tokens = sort.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
    for (const token of tokens) {
      const isDesc = token.startsWith("-");
      const key = isDesc ? token.slice(1) : token;
      const colDef = colMap.get(key);
      if (!colDef) {
        throw new QueryValidationError(`Unknown sort column "${key}" for table "${tableDef.name}"`, {
          column: key,
        });
      }
      if (!colDef.sortable) {
        throw new QueryValidationError(`Column "${key}" is not sortable on table "${tableDef.name}"`, {
          column: key,
        });
      }
      const col = drizzleCols[key];
      if (!col) continue;
      orderBy.push(isDesc ? desc(col) : asc(col));
      sortSpecs.push({ column: key, dir: isDesc ? "desc" : "asc" });
    }
  } else {
    const pkCol = drizzleCols[tableDef.primaryKey];
    if (pkCol) orderBy.push(asc(pkCol));
  }

  const offset = (page - 1) * pageSize;
  return {
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy,
    limit: pageSize,
    offset,
    page,
    pageSize,
    normalizedQ,
    filters: validatedFilters,
    sortSpecs,
  };
}

/** Executes the validated generic Drizzle query and returns `{ rows, total, page, pageSize }`. */
export async function buildQuery<T = Record<string, any>>(
  tableDef: ServerTableDef,
  rawParams: Record<string, unknown> = {},
  executor: typeof db = db,
): Promise<BuildQueryResult<T>> {
  const plan = buildQueryPlan(tableDef, rawParams);
  const table = tableDef.drizzleTable;

  try {
    const baseSelect = executor.select().from(table);
    const filteredSelect = plan.where ? baseSelect.where(plan.where) : baseSelect;
    const sortedSelect = plan.orderBy.length > 0 ? filteredSelect.orderBy(...plan.orderBy) : filteredSelect;

    const baseCount = executor.select({ count: sql<number>`count(*)::int` }).from(table);
    const filteredCount = plan.where ? baseCount.where(plan.where) : baseCount;

    const [rows, countResult] = await Promise.all([
      sortedSelect.limit(plan.limit).offset(plan.offset),
      filteredCount,
    ]);

    return {
      rows: rows as T[],
      total: Number(countResult[0]?.count ?? 0),
      page: plan.page,
      pageSize: plan.pageSize,
    };
  } catch (error) {
    console.error(`Generic query failed for "${tableDef.name}":`, error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

/** Strips columns hidden for the caller's role according to TableDefinition.columns[].hiddenForRoles. */
export function maskHiddenColumns<T extends Record<string, any>>(
  tableDef: TableDefinition,
  rows: T[],
  role: TableRole,
): T[] {
  const hiddenKeys = tableDef.columns
    .filter((c) => c.hiddenForRoles?.includes(role))
    .map((c) => c.key);
  if (hiddenKeys.length === 0) return rows;
  return rows.map((row) => {
    const copy = { ...row };
    for (const key of hiddenKeys) {
      delete copy[key];
    }
    return copy;
  });
}
