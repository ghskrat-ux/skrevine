/** Enforces x-limits, x-query, field permissions, and allowed operators before sending. */
import type { SkContractOperator, SkFieldDefinition, SkQueryValidationInput } from "../core/types";
import { skCreateContractHttpError } from "./skEnvelope";
import {
  CONTRACT_OPERATORS_BY_FIELD_TYPE,
  skExtractQFromFilters,
  skMapOperatorToContract,
} from "./skQueryBuilder";
import { DEFAULT_SK_LIMITS, skIsFieldReadable } from "./skResourceDefinition";

export function skGetAllowedContractOperatorsForField(
  fieldDef?: SkFieldDefinition
): SkContractOperator[] {
  if (!fieldDef) return ["eq", "ne", "gt", "gte", "lt", "lte", "in", "like"];
  if (!skIsFieldReadable(fieldDef) || fieldDef.filterable === false) return [];
  const byType = CONTRACT_OPERATORS_BY_FIELD_TYPE[fieldDef.type] ?? ["eq", "ne"];
  if (Array.isArray(fieldDef.filterable)) {
    const allowedSet = new Set(byType);
    return fieldDef.filterable.filter((op) => allowedSet.has(op));
  }
  return byType;
}

export function skValidateQuery({
  resourceDefinition,
  filters,
  sorters,
  q: explicitQ,
  perPage = DEFAULT_SK_LIMITS.defaultPerPage,
}: SkQueryValidationInput): void {
  const limits = {
    ...DEFAULT_SK_LIMITS,
    ...(resourceDefinition?.limits ?? {}),
  };

  if (perPage < 1 || perPage > limits.maxPerPage) {
    throw skCreateContractHttpError({
      code: "limit_exceeded",
      message: `per_page must be between 1 and ${limits.maxPerPage}`,
      details: { field: "per_page" },
    });
  }

  const { q: extractedQ, fieldFilters } = skExtractQFromFilters(filters);
  const qValue = (explicitQ ?? extractedQ).trim();

  if (qValue.length > limits.maxQChars) {
    throw skCreateContractHttpError({
      code: "limit_exceeded",
      message: `Search query exceeds ${limits.maxQChars} characters`,
      details: { field: "q" },
    });
  }

  if (qValue.length > 0 && resourceDefinition) {
    const hasSearchableReadable = Object.values(resourceDefinition.fields).some(
      (f) => skIsFieldReadable(f) && f.searchable === true
    );
    if (!hasSearchableReadable) {
      throw skCreateContractHttpError({
        code: "field_not_allowed",
        message: "No searchable readable fields available for q search",
      });
    }
  }

  if (sorters && sorters.length > limits.maxSort) {
    throw skCreateContractHttpError({
      code: "limit_exceeded",
      message: `Maximum ${limits.maxSort} sort fields allowed`,
    });
  }

  if (sorters && resourceDefinition) {
    for (const s of sorters) {
      const fieldDef = resourceDefinition.fields[s.field];
      if (!fieldDef) {
        throw skCreateContractHttpError({
          code: "field_not_allowed",
          message: `Unknown sort field "${s.field}"`,
          details: { field: s.field },
        });
      }
      if (!skIsFieldReadable(fieldDef)) {
        throw skCreateContractHttpError({
          code: "FORBIDDEN_FIELD",
          message: `Field "${s.field}" is not readable`,
          details: { field: s.field },
        });
      }
      if (fieldDef.sortable !== true) {
        throw skCreateContractHttpError({
          code: "field_not_allowed",
          message: `Field "${s.field}" is not sortable`,
          details: { field: s.field },
        });
      }
    }
  }

  let totalConditions = 0;

  for (const filter of fieldFilters) {
    if (!("field" in filter)) {
      throw skCreateContractHttpError({
        code: "operator_not_allowed",
        message: `Logical group operator "${filter.operator}" is not supported`,
      });
    }

    const mapped = skMapOperatorToContract(filter.field, filter.operator, filter.value);
    if (mapped.length === 0) continue;

    totalConditions += mapped.length;

    if (resourceDefinition) {
      const fieldDef = resourceDefinition.fields[filter.field];
      if (!fieldDef) {
        throw skCreateContractHttpError({
          code: "field_not_allowed",
          message: `Unknown filter field "${filter.field}"`,
          details: { field: filter.field },
        });
      }
      if (!skIsFieldReadable(fieldDef)) {
        throw skCreateContractHttpError({
          code: "FORBIDDEN_FIELD",
          message: `Field "${filter.field}" is not readable`,
          details: { field: filter.field },
        });
      }
      const allowedOps = skGetAllowedContractOperatorsForField(fieldDef);
      if (allowedOps.length === 0) {
        throw skCreateContractHttpError({
          code: "field_not_allowed",
          message: `Field "${filter.field}" is not filterable`,
          details: { field: filter.field },
        });
      }
      for (const cond of mapped) {
        if (!allowedOps.includes(cond.op)) {
          throw skCreateContractHttpError({
            code: "operator_not_allowed",
            message: `Operator "${cond.op}" is not allowed on field "${filter.field}"`,
            details: { field: filter.field, operator: cond.op },
          });
        }
      }
    }
  }

  if (totalConditions > limits.maxFilterConditions) {
    throw skCreateContractHttpError({
      code: "limit_exceeded",
      message: `Maximum ${limits.maxFilterConditions} filter conditions allowed`,
    });
  }
}
