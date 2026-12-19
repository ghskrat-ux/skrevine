/** Contracts and registry types for configurable media/row actions. */
import type React from "react";

export type SkMediaActionType =
  | "copy"
  | "share"
  | "call"
  | "sms"
  | "email"
  | "whatsapp"
  | "print"
  | "label";

export type SkContactActionKind = "call" | "sms" | "email" | "whatsapp";

export interface SkActionFeedback {
  ok: boolean;
  action: SkMediaActionType;
  method?: string;
  message?: string;
  cancelled?: boolean;
  error?: unknown;
}

export interface SkSharePayload {
  title?: string;
  text?: string;
  url?: string;
  files?: File[];
}

export interface SkLabelItem {
  code: string;
  title?: string;
  subtitle?: string;
  copies?: number;
}

export interface SkLabelPrintOptions {
  format?: "barcode" | "qr" | "both";
  barcodeFormat?: "CODE128" | "EAN13" | "CODE39";
  widthMm?: number;
  heightMm?: number;
  copies?: number;
  showText?: boolean;
}

export interface SkMediaActionBaseProps {
  disabled?: boolean;
  isAr?: boolean;
  label?: string;
  compact?: boolean;
  className?: string;
  onResult?: (feedback: SkActionFeedback) => void;
}

export type SkMediaActionComponent<P = Record<string, unknown>> = React.ComponentType<P>;
