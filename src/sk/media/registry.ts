/** Extensible registry mapping media field types, actions, and extensions. */
import { SkAudioField } from "./fields/SkAudioField";
import { SkBarcodeField } from "./fields/SkBarcodeField";
import { SkFileField } from "./fields/SkFileField";
import { SkImageField } from "./fields/SkImageField";
import { SkLocationField } from "./geo/SkLocationField";
import { SkSignatureField } from "./fields/SkSignatureField";
import { SkVideoField } from "./fields/SkVideoField";
import { SkImageAnnotator } from "./image-tools/SkImageAnnotator";
import { SkImageCropper } from "./image-tools/SkImageCropper";
import { SkOcrReviewField } from "./ocr/SkOcrReviewField";
import { SkSpeechButton } from "./speech/SkSpeechButton";
import { skResolveAutoValue } from "./defaults/skAutoValues";
import {
  skGetMediaActionComponent,
  skHasMediaAction,
  skListRegisteredMediaActions,
  skRegisterMediaAction,
} from "./actions/registry";
import type { SkMediaFieldComponent } from "./types";

const fieldRegistry = new Map<string, SkMediaFieldComponent>([
  ["file", SkFileField],
  ["image", SkImageField],
  ["barcode", SkBarcodeField],
  ["audio", SkAudioField],
  ["video", SkVideoField],
  ["signature", SkSignatureField],
  ["location", SkLocationField],
  ["ocr", SkOcrReviewField],
  ["crop", SkImageCropper],
  ["annotate", SkImageAnnotator],
]);

const extensionRegistry = new Map<string, unknown>([
  ["autoValue", skResolveAutoValue],
  ["speech", SkSpeechButton],
  ["ocr", SkOcrReviewField],
  ["crop", SkImageCropper],
  ["annotate", SkImageAnnotator],
]);

export function skRegisterMediaField(type: string, component: SkMediaFieldComponent): void {
  fieldRegistry.set(type, component);
}

export function skGetMediaFieldComponent(type?: string | null): SkMediaFieldComponent | undefined {
  if (!type) return undefined;
  return fieldRegistry.get(type);
}

export function skHasMediaField(type?: string | null): boolean {
  if (!type) return false;
  return fieldRegistry.has(type);
}

export function skListRegisteredMediaFields(): string[] {
  return Array.from(fieldRegistry.keys());
}

export function skRegisterMediaExtension(key: string, value: unknown): void {
  extensionRegistry.set(key, value);
}

export function skGetMediaExtension(key?: string | null): unknown {
  if (!key) return undefined;
  return extensionRegistry.get(key);
}

export function skHasMediaExtension(key?: string | null): boolean {
  if (!key) return false;
  return extensionRegistry.has(key);
}

export function skListRegisteredMediaExtensions(): string[] {
  return Array.from(extensionRegistry.keys());
}

export {
  skRegisterMediaAction,
  skGetMediaActionComponent,
  skHasMediaAction,
  skListRegisteredMediaActions,
};
