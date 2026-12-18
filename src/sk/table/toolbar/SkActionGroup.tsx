/** Grouped toolbar action menu (e.g., Data or View) preserving 2-level max progressive disclosure. */
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { SkToolbarActionItem } from "./types";

export interface SkActionGroupProps {
  action: SkToolbarActionItem;
  iconsOnly?: boolean;
  isAr?: boolean;
}

export const SkActionGroup: React.FC<SkActionGroupProps> = ({
  action,
  iconsOnly = false,
  isAr = true,
}) => {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shouldRestoreFocusRef = useRef(false);

  const items = action.items ?? [];
  const activeSubItem = activeSubId ? items.find((i) => i.id === activeSubId) ?? null : null;

  const badgeCount =
    typeof action.activeCount === "number"
      ? action.activeCount
      : items.reduce(
          (sum, child) => sum + (child.activeCount ?? (child.active ? 1 : 0)),
          0
        );

  const closeMenu = useCallback((restoreFocus = false) => {
    shouldRestoreFocusRef.current = restoreFocus;
    setOpen(false);
    setActiveSubId(null);
  }, []);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 248;
    const gap = 6;
    const winW = window.innerWidth || 1024;
    const winH = window.innerHeight || 768;
    const isRtl =
      typeof document !== "undefined"
        ? (document.documentElement.dir || (isAr ? "rtl" : "ltr")) === "rtl"
        : isAr;

    let left = isRtl ? rect.left : rect.right - menuWidth;
    if (left + menuWidth > winW - 8) left = winW - menuWidth - 8;
    if (left < 8) left = 8;

    const estHeight = 260;
    let top = rect.bottom + gap;
    if (top + estHeight > winH - 8 && rect.top > estHeight) {
      top = Math.max(8, rect.top - estHeight - gap);
    }
    setCoords({ top, left });
  }, [isAr]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, activeSubId, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };
    const onScrollOrResize = () => updatePosition();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open, closeMenu, updatePosition]);

  useEffect(() => {
    if (!open) {
      if (shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false;
        triggerRef.current?.focus?.();
      }
      return;
    }
    shouldRestoreFocusRef.current = false;
    if (activeSubItem?.renderPanel) return;
    itemRefs.current[focusedIndex]?.focus?.();
  }, [open, focusedIndex, activeSubId, activeSubItem]);

  if (items.length === 0 && !action.renderPanel) return null;

  const openAt = (idx: number) => {
    setActiveSubId(null);
    setFocusedIndex(Math.max(0, Math.min(idx, Math.max(0, items.length - 1))));
    setOpen(true);
  };

  const handleActivate = (child: SkToolbarActionItem) => {
    if (child.disabled) return;
    if (child.renderPanel) {
      setActiveSubId(child.id);
      return;
    }
    child.onSelect?.();
    closeMenu(true);
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open && e.key !== "ArrowDown") closeMenu(true);
      else openAt(0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openAt(items.length - 1);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      closeMenu(true);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (activeSubId) {
        setActiveSubId(null);
        setFocusedIndex(0);
      } else {
        closeMenu(true);
      }
      return;
    }
    if (e.key === "Tab") {
      closeMenu(false);
      return;
    }
    if (activeSubItem?.renderPanel || items.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setFocusedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setFocusedIndex(items.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = items[focusedIndex];
      if (target) handleActivate(target);
    }
  };

  const popup = open ? (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-orientation="vertical"
      aria-label={action.label}
      onKeyDown={handleMenuKeyDown}
      style={
        coords
          ? { position: "fixed", top: coords.top, left: coords.left, zIndex: 9999 }
          : { position: "fixed", top: 0, left: 0, zIndex: 9999 }
      }
      className="sk-toolbar-menu min-w-[238px] max-w-[min(92vw,320px)] rounded-lg border shadow-lg p-1.5 sk-text-xs"
    >
      <div className="sk-mobile-menu-header">
        <span className="sk-text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
          {action.label}
        </span>
        <button
          type="button"
          onClick={() => closeMenu(true)}
          aria-label={isAr ? "إغلاق" : "Close"}
          className="sk-touch-target sk-focus-ring inline-flex items-center justify-center p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {action.renderPanel ? (
        <div className="max-h-72 overflow-y-auto">
          {action.renderPanel({ close: () => closeMenu(true) })}
        </div>
      ) : activeSubItem?.renderPanel ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setActiveSubId(null);
                setFocusedIndex(0);
              }}
              className="sk-inline-btn sk-focus-ring inline-flex items-center gap-1 px-1.5 py-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium"
            >
              {isAr ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
              <span>{isAr ? "رجوع" : "Back"}</span>
            </button>
            <span className="font-semibold truncate">{activeSubItem.label}</span>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {activeSubItem.renderPanel({ close: () => closeMenu(true) })}
          </div>
        </div>
      ) : (
        <div className="space-y-0.5">
          {items.map((child, idx) => (
            <button
              key={child.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={focusedIndex === idx ? 0 : -1}
              aria-disabled={child.disabled ? "true" : undefined}
              title={child.disabled ? child.disabledReason ?? child.label : child.label}
              onClick={() => handleActivate(child)}
              className={`sk-inline-btn sk-focus-ring w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-start transition-colors ${
                child.disabled
                  ? "opacity-50 cursor-not-allowed text-slate-400"
                  : child.tone === "danger"
                  ? "text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                {child.icon && <span className="shrink-0">{child.icon}</span>}
                <span className="truncate">{child.label}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                {typeof child.activeCount === "number" && child.activeCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-200 sk-text-xs font-semibold tabular-nums">
                    {child.activeCount}
                  </span>
                ) : child.active ? (
                  <span className="w-2 h-2 rounded-full bg-sky-600" />
                ) : null}
                {child.renderPanel &&
                  (isAr ? (
                    <ChevronLeft className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  ))}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  ) : null;

  return (
    <div className="relative inline-flex shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={action.label}
        title={action.label}
        onClick={() => (open ? closeMenu(false) : openAt(0))}
        onKeyDown={handleTriggerKeyDown}
        className={`sk-touch-target sk-focus-ring sk-toolbar-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 sk-text-xs font-medium rounded-lg border whitespace-nowrap transition-colors ${
          open || badgeCount > 0
            ? "bg-sky-50 border-sky-300 text-sky-900 dark:bg-sky-950/60 dark:border-sky-600 dark:text-sky-100"
            : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
        }`}
      >
        {action.icon && <span className="shrink-0">{action.icon}</span>}
        {!iconsOnly && <span>{action.label}</span>}
        {badgeCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[1.05rem] h-[1.05rem] px-1 rounded-full bg-sky-600 text-white sk-text-xs font-bold tabular-nums">
            {badgeCount}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 shrink-0" />
      </button>
      {popup &&
        (typeof document !== "undefined" && document.body
          ? createPortal(popup, document.body)
          : popup)}
    </div>
  );
};
