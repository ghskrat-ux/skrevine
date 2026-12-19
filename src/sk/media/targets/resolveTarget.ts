/** Pure resolver mapping sanitized barcode/QR values to configurable destinations. */
import type { SkScanMode, SkScanResolveResult, SkScanTargetConfig } from "./types";

/** Trims whitespace and strips ASCII control chars without executing or parsing HTML. */
export function skSanitizeScannedValue(raw: string): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001F\u007F]+/g, "").trim();
}

export function skApplyScanMode(
  currentValue: string,
  scannedValue: string,
  mode: SkScanMode = "replace",
  separator = " "
): string {
  if (mode === "append") {
    const existing = skSanitizeScannedValue(currentValue);
    if (existing) return `${existing}${separator}${scannedValue}`;
  }
  return scannedValue;
}

function defaultRowId<TData>(row: TData): string | number {
  if (row && typeof row === "object") {
    const rec = row as Record<string, unknown>;
    if (typeof rec.id === "string" || typeof rec.id === "number") return rec.id;
    if (typeof rec.key === "string" || typeof rec.key === "number") return rec.key;
  }
  return "";
}

function applyValueToInputRef(
  ref: SkScanTargetConfig["targetRef"],
  nextValue: string
): void {
  const el = ref?.current;
  if (!el) return;
  try {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) {
      setter.call(el, nextValue);
    } else {
      el.value = nextValue;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.focus?.();
  } catch {
    el.value = nextValue;
  }
}

export interface SkResolveScanOptions {
  currentValue?: string;
  isAr?: boolean;
}

export function skResolveScanTarget<TData = Record<string, unknown>>(
  rawCode: string,
  config: SkScanTargetConfig<TData>,
  options: SkResolveScanOptions = {}
): SkScanResolveResult<TData> {
  const isAr = options.isAr ?? true;
  const mode: SkScanMode = config.mode ?? "replace";
  const sanitizedCode = skSanitizeScannedValue(rawCode);

  if (!sanitizedCode) {
    return {
      sanitizedCode: "",
      targetType: config.type,
      applied: false,
      mode,
      matched: false,
      matchedRow: null,
      matchedId: null,
      actionTaken: "ignored_empty",
    };
  }

  const baseCurrent =
    options.currentValue ??
    config.getCurrentValue?.() ??
    config.targetRef?.current?.value ??
    "";

  if (config.type === "field" || config.type === "search" || config.type === "columnFilter") {
    const nextValue = skApplyScanMode(
      baseCurrent,
      sanitizedCode,
      mode,
      config.appendSeparator ?? " "
    );
    if (config.onSetValue) {
      config.onSetValue(nextValue, config.targetKey);
      config.targetRef?.current?.focus?.();
    } else if (config.targetRef) {
      applyValueToInputRef(config.targetRef, nextValue);
    }
    const actionTaken =
      config.type === "search"
        ? "updated_search"
        : config.type === "columnFilter"
        ? "updated_filter"
        : "updated_field";
    return {
      sanitizedCode,
      targetType: config.type,
      applied: true,
      mode,
      matched: true,
      matchedRow: null,
      matchedId: null,
      actionTaken,
      nextValue,
    };
  }

  if (config.type === "lookup") {
    const matchKey = config.matchKey ?? config.targetKey ?? "code";
    const rows = config.rows ?? [];
    const targetLower = sanitizedCode.toLowerCase();
    const matchedRow =
      rows.find((row) => {
        if (!row || typeof row !== "object") return false;
        const cellVal = (row as Record<string, unknown>)[matchKey];
        if (cellVal === undefined || cellVal === null) return false;
        return skSanitizeScannedValue(String(cellVal)).toLowerCase() === targetLower;
      }) ?? null;

    if (matchedRow) {
      const id = (config.getRowId ?? defaultRowId)(matchedRow);
      const onMatch = config.onMatch ?? "none";
      if (onMatch === "openRow") config.onOpenRow?.(matchedRow, id);
      else if (onMatch === "select") config.onSelectRow?.(matchedRow, id);
      else if (onMatch === "focus") config.onFocusRow?.(matchedRow, id);
      config.onLookupMatch?.(matchedRow, sanitizedCode);
      return {
        sanitizedCode,
        targetType: "lookup",
        applied: true,
        mode,
        matched: true,
        matchedRow,
        matchedId: id,
        actionTaken: "matched_row",
      };
    }

    const onNoMatch = config.onNoMatch ?? "alert";
    if (onNoMatch === "createRow") {
      config.onAddRow?.(sanitizedCode, config.targetKey);
      return {
        sanitizedCode,
        targetType: "lookup",
        applied: true,
        mode,
        matched: false,
        matchedRow: null,
        matchedId: null,
        actionTaken: "no_match_create",
        message: isAr
          ? `لم يُعثر على "${sanitizedCode}" — تم طلب إنشاء سطر جديد.`
          : `No match for "${sanitizedCode}" — creating a new row.`,
      };
    }

    if (onNoMatch === "alert") {
      const msg = isAr
        ? `لم يتم العثور على سجل مطابق للقيمة: ${sanitizedCode}`
        : `No matching record found for: ${sanitizedCode}`;
      config.onNoMatchAlert?.(sanitizedCode, msg);
      return {
        sanitizedCode,
        targetType: "lookup",
        applied: false,
        mode,
        matched: false,
        matchedRow: null,
        matchedId: null,
        actionTaken: "no_match_alert",
        message: msg,
      };
    }

    return {
      sanitizedCode,
      targetType: "lookup",
      applied: false,
      mode,
      matched: false,
      matchedRow: null,
      matchedId: null,
      actionTaken: "no_match_alert",
    };
  }

  if (config.type === "addRow") {
    config.onAddRow?.(sanitizedCode, config.targetKey);
    return {
      sanitizedCode,
      targetType: "addRow",
      applied: true,
      mode,
      matched: false,
      matchedRow: null,
      matchedId: null,
      actionTaken: "added_row",
      nextValue: sanitizedCode,
    };
  }

  const callbackResult: SkScanResolveResult<TData> = {
    sanitizedCode,
    targetType: "callback",
    applied: true,
    mode,
    matched: true,
    matchedRow: null,
    matchedId: null,
    actionTaken: "callback",
    nextValue: sanitizedCode,
  };
  config.onCallback?.(sanitizedCode, callbackResult);
  return callbackResult;
}
