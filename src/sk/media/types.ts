/** Shared contracts and types for the sk/media field layer. */
import type React from "react";
import type { SkGeoOptions, SkLocationValue } from "./geo/types";

export type SkMediaFieldType =
  | "file"
  | "image"
  | "barcode"
  | "audio"
  | "video"
  | "signature"
  | "location";

export type SkMediaFacingMode = "user" | "environment";

export type SkMediaStorageProvider = "server" | "signedUrl" | "inline";

export interface SkMediaStorageConfig {
  provider: SkMediaStorageProvider;
  uploadUrl?: string;
  pathTemplate?: string;
  access?: "public" | "private";
  maxSizeMB?: number;
}

export interface SkMediaValue {
  url: string;
  name: string;
  mime: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
}

export type SkMediaErrorCode =
  | "PERMISSION_DENIED"
  | "DEVICE_NOT_FOUND"
  | "INSECURE_CONTEXT"
  | "DEVICE_IN_USE"
  | "NOT_SUPPORTED"
  | "INVALID_TYPE"
  | "INVALID_EXTENSION"
  | "FILE_TOO_LARGE"
  | "DURATION_EXCEEDED"
  | "UPLOAD_FAILED"
  | "UPLOAD_CANCELLED"
  | "COMPRESSION_FAILED"
  | "SCAN_FAILED"
  | "UNKNOWN";

export interface SkMediaError {
  code: SkMediaErrorCode;
  message: string;
  recoverable: boolean;
  cause?: unknown;
}

export interface SkMediaCapabilities {
  isSecureContext: boolean;
  isNativePlatform: boolean;
  isIOS: boolean;
  isStandalonePWA: boolean;
  hasMediaDevices: boolean;
  hasCamera: boolean;
  hasMicrophone: boolean;
  hasMediaRecorder: boolean;
  hasBarcodeDetector: boolean;
  hasFileCapture: boolean;
  supportedAudioMime: string | null;
  supportedVideoMime: string | null;
  hasClipboard: boolean;
  hasShare: boolean;
  hasCanShare: boolean;
  hasSpeechRecognition: boolean;
  hasPrint: boolean;
  hasGeolocation: boolean;
}

export interface SkMediaFieldOptions {
  accept?: string | string[];
  maxSizeMB?: number;
  maxDurationSec?: number;
  multiple?: boolean;
  facing?: SkMediaFacingMode;
  maxWidthOrHeight?: number;
  videoBitsPerSecond?: number;
  allowedExtensions?: string[];
  uploadUrl?: string;
  storage?: SkMediaStorageConfig;
  scan?: {
    type?: "field" | "search" | "columnFilter" | "lookup" | "addRow" | "callback";
    targetKey?: string;
    mode?: "replace" | "append";
    continuous?: boolean;
    formats?: string[];
    onMatch?: "openRow" | "select" | "focus" | "none";
    onNoMatch?: "none" | "alert" | "createRow";
    matchKey?: string;
    facing?: SkMediaFacingMode;
    appendSeparator?: string;
  };
  getHeaders?: () => Record<string, string>;
  onUpload?: SkMediaUploadHandler;
  geo?: SkGeoOptions;
  defaultCountryCode?: string;
  speech?: {
    lang?: string;
    interimResults?: boolean;
    continuous?: boolean;
    mode?: "replace" | "append";
  };
  ocr?: {
    taskId?: "extractFields" | "ocrPlateVin" | string;
    isVin?: boolean;
    useLocalTesseract?: boolean;
    lang?: string;
  };
  imageTools?: {
    crop?: boolean;
    annotate?: boolean;
    aspect?: number;
  };
}

export type SkMediaUploadProgressCallback = (percent: number) => void;

export type SkMediaUploadHandler = (
  file: Blob | File,
  meta: {
    name: string;
    mime: string;
    size: number;
    width?: number;
    height?: number;
    duration?: number;
  },
  options: {
    signal?: AbortSignal;
    onProgress?: SkMediaUploadProgressCallback;
  }
) => Promise<SkMediaValue>;

export type SkMediaFieldValue =
  | SkMediaValue
  | SkMediaValue[]
  | SkLocationValue
  | string
  | null
  | undefined;

export interface SkMediaFieldProps {
  name: string;
  label?: string;
  value?: SkMediaFieldValue;
  onChange: (value: SkMediaFieldValue) => void;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  isAr?: boolean;
  options?: SkMediaFieldOptions;
  error?: string | null;
  onError?: (err: SkMediaError | null) => void;
}

export type SkMediaFieldComponent = React.ComponentType<SkMediaFieldProps>;

export const SK_MEDIA_TYPES: readonly SkMediaFieldType[] = [
  "file",
  "image",
  "barcode",
  "audio",
  "video",
  "signature",
  "location",
] as const;

export const SK_NON_BULK_MEDIA_TYPES: readonly SkMediaFieldType[] = [
  "file",
  "image",
  "audio",
  "video",
  "signature",
  "location",
] as const;

export function skIsMediaFieldType(type: unknown): type is SkMediaFieldType {
  return typeof type === "string" && (SK_MEDIA_TYPES as readonly string[]).includes(type);
}

export function skIsMediaValue(value: unknown): value is SkMediaValue {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.url === "string" &&
    typeof v.name === "string" &&
    typeof v.mime === "string" &&
    typeof v.size === "number"
  );
}

export function skSafeMediaUrl(url: string | undefined | null): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (/^(https?:\/\/|\/|blob:|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

export function skFormatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function skFormatDuration(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
