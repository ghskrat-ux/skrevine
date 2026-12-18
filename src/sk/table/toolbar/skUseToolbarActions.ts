/** Resolves toolbar action priority, container breakpoints, and Priority+ overflow calculation. */
import { useEffect, useMemo, useRef, useState } from "react";
import { skReadStoredFontScale, skSubscribeFontScale } from "../../ui/skUseFontScale";
import type { SkActionPriority } from "../core/types";
import type {
  SkComputeToolbarActionsInput,
  SkComputeToolbarActionsResult,
  SkToolbarActionItem,
  SkToolbarTier,
  SkUseToolbarActionsOptions,
} from "./types";

const WIDE_MIN_WIDTH = 900;
const NARROW_MAX_WIDTH = 640;
const MORE_BUTTON_RESERVE_PX = 88;
const ACTION_GAP_PX = 8;

export function skGetToolbarTier(width: number): SkToolbarTier {
  if (width > 0 && width <= NARROW_MAX_WIDTH) return "narrow";
  if (width > NARROW_MAX_WIDTH && width < WIDE_MIN_WIDTH) return "medium";
  return "wide";
}

function filterVisibleActions(
  actions: SkToolbarActionItem[],
  overrides?: Partial<Record<string, SkActionPriority>>
): SkToolbarActionItem[] {
  const result: SkToolbarActionItem[] = [];
  for (const action of actions) {
    if (action.visible === false) continue;
    const priority = overrides?.[action.id] ?? action.priority;
    if (action.items) {
      const visibleChildren = filterVisibleActions(action.items, overrides);
      if (visibleChildren.length === 0 && !action.onSelect && !action.renderPanel) {
        continue;
      }
      result.push({ ...action, priority, items: visibleChildren });
    } else {
      result.push({ ...action, priority });
    }
  }
  return result;
}

function countActiveItems(actions: SkToolbarActionItem[]): number {
  let count = 0;
  for (const action of actions) {
    if (typeof action.activeCount === "number" && action.activeCount > 0) {
      count += action.activeCount;
    } else if (action.active) {
      count += 1;
    } else if (action.items && action.items.length > 0) {
      count += countActiveItems(action.items);
    }
  }
  return count;
}

function estimateActionWidth(
  action: SkToolbarActionItem,
  tier: SkToolbarTier,
  fontScale = 1
): number {
  const factor = fontScale > 1 ? fontScale : 1;
  if (typeof action.estimatedWidth === "number" && action.estimatedWidth > 0) {
    if (tier === "medium" && action.priority === "secondary") {
      return Math.round(Math.min(action.estimatedWidth, 64) * factor);
    }
    return Math.round(action.estimatedWidth * factor);
  }
  if (tier === "medium" && action.priority === "secondary") {
    return Math.round((action.items ? 72 : 48) * factor);
  }
  const labelWidth = Math.min(220, Math.max(48, action.label.length * 8 * factor + 44));
  return Math.round(action.items ? labelWidth + 16 : labelWidth);
}

export function skComputeToolbarActions({
  actions,
  containerWidth,
  measuredWidths,
  overflowMode = "auto",
  maxVisible,
  actionPriorities,
}: SkComputeToolbarActionsInput): SkComputeToolbarActionsResult {
  const filtered = filterVisibleActions(actions, actionPriorities);
  const tier = skGetToolbarTier(containerWidth);

  if (overflowMode === "never") {
    return {
      tier,
      visibleActions: filtered,
      overflowActions: [],
      overflowBadgeCount: 0,
      needsOverflowMenu: false,
    };
  }

  const primaryItems = filtered.filter((a) => a.priority === "primary");
  const secondaryItems = filtered.filter((a) => a.priority === "secondary");
  const forcedOverflowItems = filtered.filter((a) => a.priority === "overflow");

  if (overflowMode === "always" || tier === "narrow") {
    const visible =
      typeof maxVisible === "number" && maxVisible >= 0
        ? primaryItems.slice(0, maxVisible)
        : primaryItems;
    const droppedPrimary =
      typeof maxVisible === "number" && maxVisible >= 0
        ? primaryItems.slice(maxVisible)
        : [];
    const overflow = [...droppedPrimary, ...secondaryItems, ...forcedOverflowItems];
    return {
      tier,
      visibleActions: visible,
      overflowActions: overflow,
      overflowBadgeCount: countActiveItems(overflow),
      needsOverflowMenu: overflow.length > 0,
    };
  }

  const fontScale = skReadStoredFontScale();
  const hasExplicitBudget = containerWidth > 0;
  const reserve =
    forcedOverflowItems.length > 0 || secondaryItems.length > 0
      ? Math.round(MORE_BUTTON_RESERVE_PX * (fontScale > 1 ? fontScale : 1))
      : 0;
  const budget = hasExplicitBudget ? Math.max(0, containerWidth - reserve - 16) : Number.POSITIVE_INFINITY;

  let usedWidth = 0;
  const visiblePrimary: SkToolbarActionItem[] = [];
  const overflowFromPrimary: SkToolbarActionItem[] = [];

  for (const item of primaryItems) {
    if (
      typeof maxVisible === "number" &&
      visiblePrimary.length >= maxVisible
    ) {
      overflowFromPrimary.push(item);
      continue;
    }
    const itemWidth = measuredWidths?.[item.id] ?? estimateActionWidth(item, tier, fontScale);
    usedWidth += (visiblePrimary.length > 0 ? ACTION_GAP_PX : 0) + itemWidth;
    visiblePrimary.push(item);
  }

  const visibleSecondary: SkToolbarActionItem[] = [];
  const overflowSecondary: SkToolbarActionItem[] = [];

  let overflowTriggered = false;
  for (const item of secondaryItems) {
    const withinMax =
      typeof maxVisible !== "number" ||
      visiblePrimary.length + visibleSecondary.length < maxVisible;
    const itemWidth = measuredWidths?.[item.id] ?? estimateActionWidth(item, tier, fontScale);
    const nextWidth =
      usedWidth + (visiblePrimary.length + visibleSecondary.length > 0 ? ACTION_GAP_PX : 0) + itemWidth;

    if (!overflowTriggered && withinMax && nextWidth <= budget) {
      usedWidth = nextWidth;
      visibleSecondary.push(item);
    } else {
      overflowTriggered = true;
      overflowSecondary.push(item);
    }
  }

  const visibleActions = [...visiblePrimary, ...visibleSecondary];
  const overflowActions = [
    ...overflowFromPrimary,
    ...overflowSecondary,
    ...forcedOverflowItems,
  ];

  return {
    tier,
    visibleActions,
    overflowActions,
    overflowBadgeCount: countActiveItems(overflowActions),
    needsOverflowMenu: overflowActions.length > 0,
  };
}

export function skUseToolbarActions({
  actions,
  containerWidth: externalWidth,
  toolbarRef,
  overflow = "auto",
  maxVisible,
  actionPriorities,
}: SkUseToolbarActionsOptions): SkComputeToolbarActionsResult {
  const [observedWidth, setObservedWidth] = useState<number>(externalWidth ?? 0);
  const [fontScale, setFontScale] = useState<number>(() => skReadStoredFontScale());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return skSubscribeFontScale((next) => {
      setFontScale((prev) => (prev === next ? prev : next));
    });
  }, []);

  useEffect(() => {
    if (typeof externalWidth === "number" && externalWidth > 0) {
      setObservedWidth((prev) => (prev === externalWidth ? prev : externalWidth));
      return;
    }
    const el = toolbarRef?.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const scheduleUpdate = (nextWidth: number) => {
      const rounded = Math.round(nextWidth);
      if (typeof requestAnimationFrame === "undefined") {
        setObservedWidth((prev) => (prev === rounded ? prev : rounded));
        return;
      }
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        setObservedWidth((prev) => (prev === rounded ? prev : rounded));
      });
    };

    const rectWidth = el.getBoundingClientRect ? el.getBoundingClientRect().width : 0;
    if (rectWidth > 0) scheduleUpdate(rectWidth);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      scheduleUpdate(entry.contentRect.width);
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [externalWidth, toolbarRef]);

  const effectiveWidth =
    typeof externalWidth === "number" && externalWidth > 0 ? externalWidth : observedWidth;

  const prioritiesKey = JSON.stringify(actionPriorities ?? {});
  const stablePriorities = useMemo(
    () => actionPriorities,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prioritiesKey]
  );

  return useMemo(
    () =>
      skComputeToolbarActions({
        actions,
        containerWidth: effectiveWidth,
        overflowMode: overflow,
        maxVisible,
        actionPriorities: stablePriorities,
      }),
    [actions, effectiveWidth, fontScale, maxVisible, overflow, stablePriorities]
  );
}
