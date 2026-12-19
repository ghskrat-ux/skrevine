/** Extensible registry mapping action IDs (copy, share, call, sms, email, whatsapp, print, label) to components. */
import { SkContactActions } from "./SkContactActions";
import { SkCopyAction } from "./SkCopyAction";
import { SkLabelPrint } from "./SkLabelPrint";
import { SkPrintAction } from "./SkPrintAction";
import { SkShareAction } from "./SkShareAction";
import type { SkMediaActionComponent, SkMediaActionType } from "./types";

const actionRegistry = new Map<string, SkMediaActionComponent<any>>([
  ["copy", SkCopyAction],
  ["share", SkShareAction],
  ["call", SkContactActions],
  ["sms", SkContactActions],
  ["email", SkContactActions],
  ["whatsapp", SkContactActions],
  ["print", SkPrintAction],
  ["label", SkLabelPrint],
]);

export function skRegisterMediaAction(
  type: SkMediaActionType | string,
  component: SkMediaActionComponent<any>
): void {
  actionRegistry.set(type, component);
}

export function skGetMediaActionComponent(
  type?: string | null
): SkMediaActionComponent<any> | undefined {
  if (!type) return undefined;
  return actionRegistry.get(type);
}

export function skHasMediaAction(type?: string | null): boolean {
  if (!type) return false;
  return actionRegistry.has(type);
}

export function skListRegisteredMediaActions(): string[] {
  return Array.from(actionRegistry.keys());
}
