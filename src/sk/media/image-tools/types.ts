/** Interfaces for low-priority image editing tools (crop & annotate) prior to upload. */
import type { SkMediaFieldProps, SkMediaValue } from "../types";

export interface SkCropArea {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface SkImageCropperProps extends SkMediaFieldProps {
  /** Desired aspect ratio (e.g. 16 / 9 or 1). Undefined allows free crop. */
  aspect?: number;
  onCropComplete?: (blob: Blob, area: SkCropArea, original: SkMediaValue | File) => void;
}

export type SkAnnotationTool = "arrow" | "circle" | "text";

export interface SkAnnotationShape {
  id: string;
  tool: SkAnnotationTool;
  color: string;
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
  text?: string;
}

export interface SkImageAnnotatorProps extends SkMediaFieldProps {
  /** Keep the original image untouched alongside exported annotated image. */
  preserveOriginal?: boolean;
  onExportAnnotated?: (
    annotatedBlob: Blob,
    annotations: SkAnnotationShape[],
    original: SkMediaValue | File
  ) => void;
}
