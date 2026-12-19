/** Configurable scan destination contracts and types for sk/media/targets. */
import type React from "react";
import type { SkMediaFacingMode } from "../types";

export type SkScanTargetType =
  | "field"
  | "search"
  | "columnFilter"
  | "lookup"
  | "addRow"
  | "callback";

export type SkScanMode = "replace" | "append";

export type SkScanOnMatch = "openRow" | "select" | "focus" | "none";

export type SkScanOnNoMatch = "none" | "alert" | "createRow";

export type SkScanActionTaken =
  | "updated_field"
  | "updated_search"
  | "updated_filter"
  | "matched_row"
  | "added_row"
  | "callback"
  | "no_match_alert"
  | "no_match_create"
  | "ignored_empty";

export interface SkScanConfig {
  type?: SkScanTargetType;
  targetKey?: string;
  mode?: SkScanMode;
  continuous?: boolean;
  formats?: string[];
  onMatch?: SkScanOnMatch;
  onNoMatch?: SkScanOnNoMatch;
  matchKey?: string;
  facing?: SkMediaFacingMode;
  appendSeparator?: string;
}

export interface SkScanResolveResult<TData = Record<string, unknown>> {
  sanitizedCode: string;
  targetType: SkScanTargetType;
  applied: boolean;
  mode: SkScanMode;
  matched: boolean;
  matchedRow: TData | null;
  matchedId: string | number | null;
  actionTaken: SkScanActionTaken;
  nextValue?: string;
  message?: string;
}

export interface SkScanTargetConfig<TData = Record<string, unknown>> {
  type: SkScanTargetType;
  targetKey?: string;
  targetRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  mode?: SkScanMode;
  appendSeparator?: string;
  continuous?: boolean;
  formats?: string[];
  onMatch?: SkScanOnMatch;
  onNoMatch?: SkScanOnNoMatch;
  matchKey?: string;
  facing?: SkMediaFacingMode;
  rows?: TData[];
  getRowId?: (row: TData) => string | number;
  getCurrentValue?: () => string;
  onSetValue?: (nextValue: string, targetKey?: string) => void;
  onLookupMatch?: (row: TData, code: string) => void;
  onOpenRow?: (row: TData, id: string | number) => void;
  onSelectRow?: (row: TData, id: string | number) => void;
  onFocusRow?: (row: TData, id: string | number) => void;
  onAddRow?: (code: string, targetKey?: string) => void;
  onNoMatchAlert?: (code: string, message: string) => void;
  onCallback?: (code: string, result: SkScanResolveResult<TData>) => void;
}
