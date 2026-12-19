/** Extensible registry mapping media field types to their React field components. */
import { SkAudioField } from "./fields/SkAudioField";
import { SkBarcodeField } from "./fields/SkBarcodeField";
import { SkFileField } from "./fields/SkFileField";
import { SkImageField } from "./fields/SkImageField";
import { SkLocationField } from "./geo/SkLocationField";
import { SkSignatureField } from "./fields/SkSignatureField";
import { SkVideoField } from "./fields/SkVideoField";
import type { SkMediaFieldComponent } from "./types";

const fieldRegistry = new Map<string, SkMediaFieldComponent>([
  ["file", SkFileField],
  ["image", SkImageField],
  ["barcode", SkBarcodeField],
  ["audio", SkAudioField],
  ["video", SkVideoField],
  ["signature", SkSignatureField],
  ["location", SkLocationField],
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
