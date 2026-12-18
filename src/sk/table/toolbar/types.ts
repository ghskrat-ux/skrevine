/** TypeScript types for progressive disclosure toolbars, action groups, and overflow menus. */
import type React from "react";
import type { SkActionPriority, SkToolbarConfig, SkToolbarOverflowMode } from "../core/types";

export type SkToolbarTier = "wide" | "medium" | "narrow";

export interface SkToolbarRenderContext {
  tier: SkToolbarTier;
  compactIconsOnly: boolean;
}

export interface SkToolbarPanelContext {
  close: () => void;
}

export interface SkToolbarActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  priority: SkActionPriority;
  group?: string;
  visible?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  active?: boolean;
  activeCount?: number;
  tone?: "default" | "primary" | "danger";
  estimatedWidth?: number;
  onSelect?: () => void;
  items?: SkToolbarActionItem[];
  renderInline?: (ctx: SkToolbarRenderContext) => React.ReactNode;
  renderPanel?: (ctx: SkToolbarPanelContext) => React.ReactNode;
}

export interface SkComputeToolbarActionsInput {
  actions: SkToolbarActionItem[];
  containerWidth: number;
  measuredWidths?: Record<string, number>;
  overflowMode?: SkToolbarOverflowMode;
  maxVisible?: number;
  actionPriorities?: Partial<Record<string, SkActionPriority>>;
}

export interface SkComputeToolbarActionsResult {
  tier: SkToolbarTier;
  visibleActions: SkToolbarActionItem[];
  overflowActions: SkToolbarActionItem[];
  overflowBadgeCount: number;
  needsOverflowMenu: boolean;
}

export interface SkUseToolbarActionsOptions extends SkToolbarConfig {
  actions: SkToolbarActionItem[];
  containerWidth?: number;
  toolbarRef?: React.RefObject<HTMLElement | null>;
}
