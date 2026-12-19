/** Builds contract query params (sort, filter[field][op], q, per_page, after, include_total). */
import type { CrudFilter, CrudSort } from "@refinedev/core";
import type { SkContractOperator, SkFieldType } from "../core/types";
import { skCreateContractHttpError } from "./skEnvelope";

export const CONTRACT_OPERATORS_BY_FIELD_TYPE: Record<SkFieldType, SkContractOperator[]> = {
  string: ["eq", "ne", "in", "like"],
  int: ["eq", "ne", "gt", "gte", "lt", "lte", "in"],
  decimal: ["eq", "ne", "gt", "gte", "lt", "lte", "in"],
  date: ["eq", "ne", "gt", "gte", "lt", "lte", "in"],
  datetime: ["eq", "ne", "gt", "gte", "lt", "lte", "in"],
  bool: ["eq", "ne"],
  uuid: ["eq", "ne", "in"],
  barcode: ["eq", "ne", "in", "like"],
  file: [],
  image: [],
  audio: [],
  video: [],
  signature: [],
  location: [],
};

const PASSTHROUGH_OPS = new Set<SkContractOperator>([
  "eq",
  "ne",
  "gt",
  "gte",
  "lt",
  "lte",
  "in",
  "like",
]);

export interface SkMappedCondition {
  field: string;
  op: SkContractOperator;
  value: string;
}

export function skMapOperatorToContract(
  field: string,
  operator: string,
  value: unknown
): SkMappedCondition[] {
  if (
    operator === "startswith" ||
    operator === "endswith" ||
    operator === "or" ||
    operator === "and" ||
    operator === "null" ||
    operator === "nnull" ||
    operator === "ncontains" ||
    operator === "ncontainss" ||
    operator === "containss"
  ) {
    throw skCreateContractHttpError({
      code: "operator_not_allowed",
      message: `Operator "${operator}" is not supported by the API contract`,
      details: { field, operator },
    });
  }

  if (operator === "contains") {
    if (value === undefined || value === null || value === "") return [];
    return [{ field, op: "like", value: String(value) }];
  }

  if (operator === "between") {
    const arr = Array.isArray(value) ? value : String(value ?? "").split(",");
    const min = arr[0];
    const max = arr[1];
    const out: SkMappedCondition[] = [];
    if (min !== undefined && min !== null && min !== "") {
      out.push({ field, op: "gte", value: String(min) });
    }
    if (max !== undefined && max !== null && max !== "") {
      out.push({ field, op: "lte", value: String(max) });
    }
    return out;
  }

  if (PASSTHROUGH_OPS.has(operator as SkContractOperator)) {
    if (operator === "in") {
      const list = Array.isArray(value)
        ? value.map(String).filter((v) => v !== "")
        : String(value ?? "")
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
      if (list.length === 0) return [];
      return [{ field, op: "in", value: list.join(",") }];
    }
    if (value === undefined || value === null || value === "") return [];
    return [{ field, op: operator as SkContractOperator, value: String(value) }];
  }

  throw skCreateContractHttpError({
    code: "operator_not_allowed",
    message: `Operator "${operator}" is not supported`,
    details: { field, operator },
  });
}

export interface SkBuildQueryParamsInput {
  filters?: CrudFilter[];
  sorters?: CrudSort[];
  perPage?: number;
  after?: string | null;
  includeTotal?: boolean;
  q?: string;
}

export function skExtractQFromFilters(filters?: CrudFilter[]): {
  q: string;
  fieldFilters: CrudFilter[];
} {
  let q = "";
  const fieldFilters: CrudFilter[] = [];
  if (!filters) return { q, fieldFilters };

  for (const filter of filters) {
    if (!("field" in filter)) {
      fieldFilters.push(filter);
      continue;
    }
    if (filter.field === "q") {
      q = filter.value === undefined || filter.value === null ? "" : String(filter.value).trim();
    } else {
      fieldFilters.push(filter);
    }
  }
  return { q, fieldFilters };
}

export function skBuildQueryParams({
  filters,
  sorters,
  perPage = 25,
  after,
  includeTotal = false,
  q: explicitQ,
}: SkBuildQueryParamsInput): URLSearchParams {
  const params = new URLSearchParams();
  params.set("per_page", String(perPage));

  if (after) {
    params.set("after", after);
  }

  if (includeTotal) {
    params.set("include_total", "true");
  }

  if (sorters && sorters.length > 0) {
    const sortTokens = sorters.map((s) => (s.order === "desc" ? `-${s.field}` : s.field));
    params.set("sort", sortTokens.join(","));
  }

  const { q: extractedQ, fieldFilters } = skExtractQFromFilters(filters);
  const qValue = (explicitQ ?? extractedQ).trim();
  if (qValue) {
    params.set("q", qValue);
  }

  for (const filter of fieldFilters) {
    if (!("field" in filter)) {
      throw skCreateContractHttpError({
        code: "operator_not_allowed",
        message: `Logical group operator "${filter.operator}" is not supported`,
      });
    }
    const mapped = skMapOperatorToContract(filter.field, filter.operator, filter.value);
    for (const cond of mapped) {
      params.append(`filter[${cond.field}][${cond.op}]`, cond.value);
    }
  }

  return params;
}
