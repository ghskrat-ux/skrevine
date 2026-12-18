/** Independent column filter hook restricted to contract-supported operators. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LogicalFilter } from "@refinedev/core";
import type {
  SkColumnFilterConfig,
  SkColumnFilterState,
  SkContractOperator,
  SkFeatureResult,
  SkFieldDefinition,
  SkFilterOperator,
  SkFiltersSchema,
  SkFilterType,
  SkResourceDefinition,
  SkUseFiltersProps,
  SkUseFiltersReturn,
} from "../../core/types";

const EMPTY_VALUES: Record<string, SkColumnFilterState> = {};

export function getDefaultOperatorForType(type: SkFilterType): SkFilterOperator {
  switch (type) {
    case "text":
      return "contains";
    case "numberRange":
    case "dateRange":
      return "between";
    case "multiSelect":
      return "in";
    case "number":
    case "select":
    case "date":
    case "boolean":
    default:
      return "eq";
  }
}

export function getAllowedOperatorsForType(type: SkFilterType): SkFilterOperator[] {
  switch (type) {
    case "text":
      return ["contains", "eq", "ne"];
    case "number":
      return ["eq", "ne", "gt", "gte", "lt", "lte"];
    case "date":
      return ["eq", "ne", "gt", "gte", "lt", "lte"];
    case "numberRange":
    case "dateRange":
      return ["between"];
    case "multiSelect":
      return ["in"];
    case "select":
    case "boolean":
    default:
      return ["eq", "ne"];
  }
}

function mapContractOpToFilterOp(op: SkContractOperator): SkFilterOperator {
  return op === "like" ? "contains" : op;
}

export function skFilterSchemaFromResourceDefinition(
  def?: SkResourceDefinition | null
): SkFiltersSchema {
  if (!def) return {};
  const schema: SkFiltersSchema = {};
  for (const field of Object.values(def.fields)) {
    if (field.read === false || field.filterable === false || field.filterable === undefined) {
      continue;
    }
    const allowedContractOps: SkContractOperator[] = Array.isArray(field.filterable)
      ? field.filterable
      : field.type === "string"
      ? ["eq", "ne", "in", "like"]
      : field.type === "bool"
      ? ["eq", "ne"]
      : field.type === "uuid"
      ? ["eq", "ne", "in"]
      : ["eq", "ne", "gt", "gte", "lt", "lte", "in"];

    let type: SkFilterType = "text";
    if (field.options && field.options.length > 0) {
      type = allowedContractOps.includes("in") && !allowedContractOps.includes("eq")
        ? "multiSelect"
        : allowedContractOps.includes("in")
        ? "multiSelect"
        : "select";
    } else if (field.type === "bool") {
      type = "boolean";
    } else if (field.type === "int" || field.type === "decimal") {
      type = "number";
    } else if (field.type === "date" || field.type === "datetime") {
      type = "date";
    }

    const mappedOps = allowedContractOps.map(mapContractOpToFilterOp);
    const defaultOp = mappedOps.includes(getDefaultOperatorForType(type))
      ? getDefaultOperatorForType(type)
      : mappedOps[0] ?? "eq";

    schema[field.name] = {
      type,
      operator: defaultOp,
      allowedOperators: mappedOps,
      options: field.options,
      allowOperatorSwitch: mappedOps.length > 1,
    };
  }
  return schema;
}

function isEmptyFilterValue(value: unknown, type: SkFilterType): boolean {
  if (value === undefined || value === null || value === "") return true;
  if (type === "multiSelect") {
    return !Array.isArray(value) || value.length === 0;
  }
  if (type === "numberRange" || type === "dateRange") {
    if (!Array.isArray(value)) return true;
    const [min, max] = value;
    return (min === undefined || min === "") && (max === undefined || max === "");
  }
  return false;
}

function buildCrudFilters(
  values: Record<string, SkColumnFilterState>,
  schema: SkFiltersSchema
): LogicalFilter[] {
  const result: LogicalFilter[] = [];
  for (const [field, state] of Object.entries(values)) {
    const config = schema[field];
    if (!config) continue;
    if (isEmptyFilterValue(state.value, config.type)) continue;

    result.push({
      field,
      operator: state.operator || config.operator || getDefaultOperatorForType(config.type),
      value: state.value,
    });
  }
  return result;
}

export function skUseFilters({
  enabled = true,
  columns,
  serverFilters = null,
  source = "auto",
  initialValues,
  onChange,
}: SkUseFiltersProps = {}): SkUseFiltersReturn &
  SkFeatureResult<
    Pick<SkUseFiltersReturn, "schema" | "serverSchema" | "activeSource" | "values" | "crudFilters" | "activeCount">,
    Pick<
      SkUseFiltersReturn,
      | "hasColumnFilter"
      | "getColumnConfig"
      | "getColumnState"
      | "setColumnFilter"
      | "setColumnOperator"
      | "replaceAllValues"
      | "clearColumnFilter"
      | "clearAllFilters"
    >
  > {
  const [values, setValues] = useState<Record<string, SkColumnFilterState>>(
    () => initialValues ?? {}
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const { schema, activeSource } = useMemo<{
    schema: SkFiltersSchema;
    activeSource: "server" | "manual";
  }>(() => {
    if (!enabled) return { schema: {}, activeSource: "manual" };
    const hasServer = Boolean(serverFilters && Object.keys(serverFilters).length > 0);
    if (source === "manual") {
      return { schema: columns ?? {}, activeSource: "manual" };
    }
    if (source === "server") {
      return { schema: serverFilters ?? {}, activeSource: "server" };
    }
    if (hasServer) {
      return {
        schema: { ...serverFilters, ...(columns ?? {}) },
        activeSource: "server",
      };
    }
    return { schema: columns ?? {}, activeSource: "manual" };
  }, [columns, enabled, serverFilters, source]);

  const crudFilters = useMemo(
    () => (enabled ? buildCrudFilters(values, schema) : []),
    [enabled, schema, values]
  );

  const prevSerializedRef = useRef<string>("[]");
  useEffect(() => {
    if (!enabled) return;
    const serialized = JSON.stringify(crudFilters);
    if (serialized !== prevSerializedRef.current) {
      prevSerializedRef.current = serialized;
      onChangeRef.current?.(crudFilters);
    }
  }, [crudFilters, enabled]);

  const getColumnConfig = useCallback(
    (field: string): SkColumnFilterConfig | undefined => (enabled ? schema[field] : undefined),
    [enabled, schema]
  );

  const hasColumnFilter = useCallback(
    (field: string): boolean => (enabled ? Boolean(schema[field]) : false),
    [enabled, schema]
  );

  const getColumnState = useCallback(
    (field: string): SkColumnFilterState | undefined => (enabled ? values[field] : undefined),
    [enabled, values]
  );

  const setColumnFilter = useCallback(
    (field: string, value: unknown, operator?: SkFilterOperator) => {
      if (!enabled) return;
      const config = schema[field];
      if (!config) return;

      setValues((prev) => {
        const currentOp =
          operator ??
          prev[field]?.operator ??
          config.operator ??
          getDefaultOperatorForType(config.type);

        if (isEmptyFilterValue(value, config.type)) {
          const next = { ...prev };
          delete next[field];
          return next;
        }

        return {
          ...prev,
          [field]: {
            value,
            operator: currentOp,
          },
        };
      });
    },
    [enabled, schema]
  );

  const setColumnOperator = useCallback(
    (field: string, operator: SkFilterOperator) => {
      if (!enabled) return;
      const config = schema[field];
      if (!config) return;
      setValues((prev) => {
        const existing = prev[field];
        if (!existing) {
          return {
            ...prev,
            [field]: { value: "", operator },
          };
        }
        return {
          ...prev,
          [field]: { ...existing, operator },
        };
      });
    },
    [enabled, schema]
  );

  const replaceAllValues = useCallback(
    (nextValues: Record<string, SkColumnFilterState>) => {
      if (!enabled) return;
      setValues(nextValues ?? {});
    },
    [enabled]
  );

  const clearColumnFilter = useCallback(
    (field: string) => {
      if (!enabled) return;
      setValues((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    },
    [enabled]
  );

  const clearAllFilters = useCallback(() => {
    if (!enabled) return;
    setValues({});
  }, [enabled]);

  const actions = useMemo(
    () => ({
      hasColumnFilter,
      getColumnConfig,
      getColumnState,
      setColumnFilter,
      setColumnOperator,
      replaceAllValues,
      clearColumnFilter,
      clearAllFilters,
    }),
    [
      clearAllFilters,
      clearColumnFilter,
      getColumnConfig,
      getColumnState,
      hasColumnFilter,
      replaceAllValues,
      setColumnFilter,
      setColumnOperator,
    ]
  );

  const activeServerSchema = enabled ? serverFilters : null;
  const activeValues = enabled ? values : EMPTY_VALUES;

  const state = useMemo(
    () => ({
      schema,
      serverSchema: activeServerSchema,
      activeSource,
      values: activeValues,
      crudFilters,
      activeCount: crudFilters.length,
    }),
    [activeServerSchema, activeSource, activeValues, crudFilters, schema]
  );

  return useMemo(
    () => ({
      enabled,
      state,
      actions,
      schema,
      serverSchema: activeServerSchema,
      activeSource,
      values: activeValues,
      crudFilters,
      activeCount: crudFilters.length,
      ...actions,
    }),
    [actions, activeServerSchema, activeSource, activeValues, crudFilters, enabled, schema, state]
  );
}
