/** Generic auto-generated FilterPanel driven strictly by TableDefinition.columns (Drawer on mobile, Popover on desktop). */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Filter, X } from "lucide-react";
import {
  ALLOWED_OPERATORS_BY_TYPE,
  TABLE_REGISTRY,
  UNIFIED_TABLE_NAME,
  resolveTableName,
  type FilterOperator,
  type QueryFilter,
  type TableColumnDef,
} from "../../shared/tableRegistry";
import { API_URL } from "../platform";
import { getAuthHeaders } from "../providers/authProvider";

export interface FilterPanelProps {
  table: string;
  filters: QueryFilter[];
  onApply: (next: QueryFilter[]) => void;
  onClear: () => void;
  isAr?: boolean;
}

interface DraftFilterState {
  op: FilterOperator;
  value: string;
  value2: string;
  multi: string[];
}

const OP_LABELS: Record<FilterOperator, { ar: string; en: string }> = {
  contains: { ar: "يحتوي", en: "Contains" },
  equals: { ar: "يساوي", en: "Equals" },
  startsWith: { ar: "يبدأ بـ", en: "Starts with" },
  eq: { ar: "=", en: "=" },
  gte: { ar: "≥", en: "≥" },
  lte: { ar: "≤", en: "≤" },
  between: { ar: "بين", en: "Between" },
  in: { ar: "ضمن", en: "In" },
  notIn: { ar: "ليس ضمن", en: "Not in" },
  is: { ar: "يساوي", en: "Is" },
};

function defaultOpFor(col: TableColumnDef): FilterOperator {
  return ALLOWED_OPERATORS_BY_TYPE[col.type][0];
}

function toDraftMap(cols: TableColumnDef[], filters: QueryFilter[]): Record<string, DraftFilterState> {
  const map: Record<string, DraftFilterState> = {};
  for (const col of cols) {
    const existing = filters.find((f) => f.column === col.key);
    if (!existing) {
      map[col.key] = { op: defaultOpFor(col), value: "", value2: "", multi: [] };
      continue;
    }
    if (existing.op === "between" && Array.isArray(existing.value)) {
      map[col.key] = {
        op: existing.op,
        value: String(existing.value[0] ?? ""),
        value2: String(existing.value[1] ?? ""),
        multi: [],
      };
    } else if (Array.isArray(existing.value)) {
      map[col.key] = {
        op: existing.op,
        value: "",
        value2: "",
        multi: existing.value.map(String),
      };
    } else {
      map[col.key] = {
        op: existing.op,
        value: String(existing.value ?? ""),
        value2: "",
        multi: [],
      };
    }
  }
  return map;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  table,
  filters,
  onApply,
  onClear,
  isAr = true,
}) => {
  const canonical = resolveTableName(table);
  const filterableCols = useMemo<TableColumnDef[]>(() => {
    if (canonical === UNIFIED_TABLE_NAME) {
      const seen = new Set<string>();
      const out: TableColumnDef[] = [];
      for (const def of Object.values(TABLE_REGISTRY)) {
        for (const col of def.columns) {
          if (col.filterable && !seen.has(col.key)) {
            seen.add(col.key);
            out.push(col);
          }
        }
      }
      return out;
    }
    return (TABLE_REGISTRY[canonical]?.columns ?? []).filter((c) => c.filterable);
  }, [canonical]);

  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(max-width: 767px)").matches;
  });
  const [draft, setDraft] = useState<Record<string, DraftFilterState>>(() => toDraftMap(filterableCols, filters));
  const [relationOptions, setRelationOptions] = useState<Record<string, Array<{ value: string; label: string }>>>({});
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (!open || !isMobile || typeof document === "undefined" || !document.body) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (open) {
      setDraft(toDraftMap(filterableCols, filters));
    }
  }, [open, filterableCols, filters]);

  // Fetch relation option lists generically through /api/query/:relTable
  useEffect(() => {
    if (!open) return;
    const relCols = filterableCols.filter((c) => c.type === "relation" && c.relation);
    const missing = relCols.filter((c) => !relationOptions[c.relation!.table]);
    if (missing.length === 0) return;

    const controller = new AbortController();
    Promise.all(
      missing.map(async (c) => {
        const rel = c.relation!;
        try {
          const res = await fetch(`${API_URL}/query/${encodeURIComponent(rel.table)}?page=1&pageSize=100`, {
            headers: getAuthHeaders(),
            signal: controller.signal,
          });
          const json = await res.json().catch(() => null);
          const rows = res.ok && json?.ok && Array.isArray(json.data?.rows) ? json.data.rows : [];
          return [
            rel.table,
            rows.map((r: Record<string, any>) => ({
              value: String(r.id),
              label: String(r[rel.labelColumn] ?? `#${r.id}`),
            })),
          ] as const;
        } catch {
          return [rel.table, []] as const;
        }
      }),
    ).then((entries) => {
      if (controller.signal.aborted) return;
      setRelationOptions((prev) => {
        const next = { ...prev };
        for (const [k, opts] of entries) next[k] = opts;
        return next;
      });
    });

    return () => controller.abort();
  }, [open, filterableCols, relationOptions]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const updateDraft = useCallback((key: string, patch: Partial<DraftFilterState>) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  }, []);

  const handleApply = useCallback(() => {
    const next: QueryFilter[] = [];
    for (const col of filterableCols) {
      const state = draft[col.key];
      if (!state) continue;
      if (col.type === "enum" || col.type === "relation") {
        if (state.multi.length > 0) {
          next.push({ column: col.key, op: state.op, value: state.multi });
        }
      } else if (col.type === "boolean") {
        if (state.value === "true" || state.value === "false") {
          next.push({ column: col.key, op: "is", value: state.value === "true" });
        }
      } else if (state.op === "between") {
        if (state.value.trim() !== "" && state.value2.trim() !== "") {
          next.push({
            column: col.key,
            op: "between",
            value: [
              col.type === "number" || col.type === "currency" ? Number(state.value) : state.value.trim(),
              col.type === "number" || col.type === "currency" ? Number(state.value2) : state.value2.trim(),
            ],
          });
        }
      } else if (state.value.trim() !== "") {
        next.push({
          column: col.key,
          op: state.op,
          value: col.type === "number" || col.type === "currency" ? Number(state.value) : state.value.trim(),
        });
      }
    }
    onApply(next);
    setOpen(false);
  }, [filterableCols, draft, onApply]);

  const handleClear = useCallback(() => {
    setDraft(toDraftMap(filterableCols, []));
    onClear();
    setOpen(false);
  }, [filterableCols, onClear]);

  if (filterableCols.length === 0) return null;

  const activeCount = filters.length;

  const dialogContent = open ? (
    <>
      <div
        className={isMobile ? "fixed inset-0 z-[9998] bg-slate-950/50" : "fixed inset-0 z-40 bg-transparent"}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal={isMobile ? true : undefined}
        aria-label={isAr ? "خيارات التصفية" : "Filter options"}
        className={
          isMobile
            ? "sk-filter-dialog fixed inset-0 z-[9999] flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            : "sk-filter-dialog absolute end-0 top-full mt-2 z-50 flex flex-col w-[420px] max-h-[70vh] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xl"
        }
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2 className="sk-text-base font-bold text-slate-900 dark:text-white">
            {isAr ? "التصفية" : "Filters"}
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={isAr ? "إغلاق التصفية" : "Close filters"}
            className="sk-touch-target min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4">
          {filterableCols.map((col) => {
            const state = draft[col.key] ?? { op: defaultOpFor(col), value: "", value2: "", multi: [] };
            const ops = ALLOWED_OPERATORS_BY_TYPE[col.type];
            const label = isAr ? col.label : col.labelEn;

            return (
              <div key={col.key} className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-3 last:border-b-0">
                <div className="flex items-center justify-between gap-2">
                  <label className="sk-text-xs font-semibold text-slate-800 dark:text-slate-200">{label}</label>
                  {ops.length > 1 && (
                    <select
                      value={state.op}
                      aria-label={`${label} operator`}
                      onChange={(e) => updateDraft(col.key, { op: e.target.value as FilterOperator })}
                      className="sk-focus-ring rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 sk-text-xs text-slate-900 dark:text-slate-100"
                    >
                      {ops.map((op) => (
                        <option key={op} value={op}>
                          {isAr ? OP_LABELS[op].ar : OP_LABELS[op].en}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {col.type === "text" && (
                  <input
                    type="text"
                    value={state.value}
                    onChange={(e) => updateDraft(col.key, { value: e.target.value })}
                    placeholder={label}
                    className="sk-touch-target sk-focus-ring w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 sk-text-sm"
                  />
                )}

                {(col.type === "number" || col.type === "currency") && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={state.value}
                      onChange={(e) => updateDraft(col.key, { value: e.target.value })}
                      placeholder={state.op === "between" ? (isAr ? "من" : "Min") : label}
                      className="sk-touch-target sk-focus-ring w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 sk-text-sm"
                    />
                    {state.op === "between" && (
                      <input
                        type="number"
                        value={state.value2}
                        onChange={(e) => updateDraft(col.key, { value2: e.target.value })}
                        placeholder={isAr ? "إلى" : "Max"}
                        className="sk-touch-target sk-focus-ring w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 sk-text-sm"
                      />
                    )}
                  </div>
                )}

                {col.type === "date" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={state.value}
                      onChange={(e) => updateDraft(col.key, { value: e.target.value })}
                      className="sk-touch-target sk-focus-ring w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 sk-text-sm"
                    />
                    {state.op === "between" && (
                      <input
                        type="date"
                        value={state.value2}
                        onChange={(e) => updateDraft(col.key, { value2: e.target.value })}
                        className="sk-touch-target sk-focus-ring w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 sk-text-sm"
                      />
                    )}
                  </div>
                )}

                {col.type === "boolean" && (
                  <select
                    value={state.value}
                    onChange={(e) => updateDraft(col.key, { value: e.target.value })}
                    className="sk-touch-target sk-focus-ring w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 sk-text-sm"
                  >
                    <option value="">{isAr ? "الكل" : "Any"}</option>
                    <option value="true">{isAr ? "نعم" : "Yes"}</option>
                    <option value="false">{isAr ? "لا" : "No"}</option>
                  </select>
                )}

                {(col.type === "enum" || col.type === "relation") && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {(col.type === "enum"
                      ? (col.enumValues ?? []).map((o) => ({ value: o.value, label: isAr ? o.label : o.labelEn }))
                      : relationOptions[col.relation?.table ?? ""] ?? []
                    ).map((opt) => {
                      const checked = state.multi.includes(opt.value);
                      return (
                        <label
                          key={opt.value}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border sk-text-xs cursor-pointer transition-colors ${
                            checked
                              ? "border-sky-500 bg-sky-50 dark:bg-sky-950 text-sky-900 dark:text-sky-100 font-medium"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextMulti = e.target.checked
                                ? [...state.multi, opt.value]
                                : state.multi.filter((v) => v !== opt.value);
                              updateDraft(col.key, { multi: nextMulti });
                            }}
                            className="rounded border-slate-300 dark:border-slate-600 text-sky-600"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50 dark:bg-slate-900 md:rounded-b-xl">
          <button
            type="button"
            onClick={handleClear}
            className="sk-touch-target min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 sk-text-xs font-medium"
          >
            {isAr ? "مسح الكل" : "Clear all"}
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="sk-touch-target min-h-[44px] px-5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white sk-text-xs font-semibold"
          >
            {isAr ? "تطبيق" : "Apply"}
          </button>
        </div>
      </div>
    </>
  ) : null;

  const canPortal = isMobile && typeof document !== "undefined" && Boolean(document.body);

  return (
    <div ref={panelRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="sk-touch-target sk-focus-ring min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 sk-text-xs font-medium whitespace-nowrap"
      >
        <Filter className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
        <span>{isAr ? "تصفية" : "Filters"}</span>
        {activeCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-sky-600 text-white sk-text-xs font-semibold">
            {activeCount}
          </span>
        )}
      </button>

      {dialogContent && (canPortal ? createPortal(dialogContent, document.body) : dialogContent)}
    </div>
  );
};
