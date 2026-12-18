/** Responsive single-row toolbar implementing Priority+ progressive disclosure. */
import React, { useRef } from "react";
import { useTranslate } from "@refinedev/core";
import type { SkToolbarConfig } from "../core/types";
import { SkActionGroup } from "./SkActionGroup";
import { SkOverflowMenu } from "./SkOverflowMenu";
import { skUseToolbarActions } from "./skUseToolbarActions";
import type { SkToolbarActionItem } from "./types";

export interface SkToolbarProps {
  actions: SkToolbarActionItem[];
  containerWidth?: number;
  config?: SkToolbarConfig;
  isAr?: boolean;
  className?: string;
}

export const SkToolbar: React.FC<SkToolbarProps> = ({
  actions,
  containerWidth,
  config,
  isAr = true,
  className = "",
}) => {
  const t = useTranslate();
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  const {
    tier,
    visibleActions,
    overflowActions,
    overflowBadgeCount,
    needsOverflowMenu,
  } = skUseToolbarActions({
    actions,
    containerWidth,
    toolbarRef,
    overflow: config?.overflow,
    maxVisible: config?.maxVisible,
    actionPriorities: config?.actionPriorities,
  });

  if (visibleActions.length === 0 && overflowActions.length === 0) return null;

  const startActions = visibleActions.filter((a) => a.group !== "end");
  const endActions = visibleActions.filter((a) => a.group === "end");

  const renderActionNode = (action: SkToolbarActionItem) => {
    const compactIconsOnly = tier === "medium" && action.priority === "secondary";

    if (action.renderInline) {
      return (
        <div key={action.id} className="shrink-0 min-w-0">
          {action.renderInline({ tier, compactIconsOnly })}
        </div>
      );
    }

    if ((action.items && action.items.length > 0) || action.renderPanel) {
      return (
        <SkActionGroup
          key={action.id}
          action={action}
          iconsOnly={compactIconsOnly}
          isAr={isAr}
        />
      );
    }

    const toneClass =
      action.tone === "primary"
        ? "bg-sky-600 text-white border-sky-600 hover:bg-sky-700"
        : action.tone === "danger"
        ? "bg-white text-rose-700 border-rose-200 hover:bg-rose-50"
        : action.active
        ? "bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100"
        : "sk-toolbar-btn bg-white text-slate-700 border-slate-300 hover:bg-slate-50";

    return (
      <button
        key={action.id}
        type="button"
        disabled={action.disabled}
        aria-label={action.label}
        title={action.disabled ? action.disabledReason ?? action.label : action.label}
        onClick={action.onSelect}
        className={`sk-touch-target sk-focus-ring inline-flex items-center gap-1.5 px-2.5 py-1.5 sk-text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors ${toneClass}`}
      >
        {action.icon && <span className="shrink-0">{action.icon}</span>}
        {!compactIconsOnly && <span>{action.label}</span>}
        {typeof action.activeCount === "number" && action.activeCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[1.05rem] h-[1.05rem] px-1 rounded-full bg-sky-700 text-white sk-text-xs font-bold tabular-nums">
            {action.activeCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      ref={toolbarRef}
      data-tier={tier}
      className={`sk-toolbar flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 min-w-0 max-w-full ${className}`}
    >
      <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
        {startActions.map(renderActionNode)}
      </div>

      <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
        {endActions.map(renderActionNode)}
        {needsOverflowMenu && (
          <SkOverflowMenu
            actions={overflowActions}
            badgeCount={overflowBadgeCount}
            label={t("sk.toolbar.moreLabel", undefined, isAr ? "المزيد" : "More")}
            ariaLabel={t(
              "sk.toolbar.moreActions",
              undefined,
              isAr ? "المزيد من الإجراءات" : "More actions"
            )}
            showLabel={tier === "wide"}
            isAr={isAr}
          />
        )}
      </div>
    </div>
  );
};
