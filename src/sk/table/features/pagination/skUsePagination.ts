/** Independent pagination feature hook supporting cursor-based pages and optional totals. */
import { useCallback, useState } from "react";
import type { SkFeatureResult } from "../../core/types";

export interface SkUsePaginationOptions {
  enabled?: boolean;
  initialPage?: number;
  initialPageSize?: number;
  currentPage?: number;
  pageSize?: number;
  total?: number;
  totalIncluded?: boolean;
  hasNext?: boolean;
  cachedPages?: number[];
  maxPerPage?: number;
  onPageChange?: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
}

export interface SkPaginationState {
  currentPage: number;
  pageSize: number;
  pageCount: number;
  total: number;
  totalIncluded: boolean;
  hasNext: boolean;
  cachedPages: number[];
}

export interface SkPaginationActions {
  setCurrentPage: (page: number) => void;
  setPageSize: (size: number) => void;
  nextPage: () => void;
  prevPage: () => void;
  resetToFirstPage: () => void;
  canJumpToPage: (page: number) => boolean;
}

export function skUsePagination({
  enabled = true,
  initialPage = 1,
  initialPageSize = 25,
  currentPage: controlledPage,
  pageSize: controlledPageSize,
  total = 0,
  totalIncluded = false,
  hasNext = false,
  cachedPages = [1],
  maxPerPage = 200,
  onPageChange,
  onPageSizeChange,
}: SkUsePaginationOptions = {}): SkFeatureResult<SkPaginationState, SkPaginationActions> {
  const [internalPage, setInternalPage] = useState(initialPage);
  const [internalSize, setInternalSize] = useState(Math.min(maxPerPage, initialPageSize));

  const currentPage = controlledPage ?? internalPage;
  const pageSize = Math.min(maxPerPage, controlledPageSize ?? internalSize);
  const pageCount = totalIncluded
    ? Math.max(1, Math.ceil(total / Math.max(1, pageSize)))
    : Math.max(currentPage + (hasNext ? 1 : 0), ...cachedPages, 1);

  const canJumpToPage = useCallback(
    (targetPage: number): boolean => {
      if (!enabled || targetPage < 1) return false;
      if (targetPage === 1 || targetPage === currentPage) return true;
      if (targetPage === currentPage - 1 && currentPage > 1) return true;
      if (targetPage === currentPage + 1 && hasNext) return true;
      return cachedPages.includes(targetPage);
    },
    [cachedPages, currentPage, enabled, hasNext]
  );

  const setCurrentPage = useCallback(
    (next: number) => {
      if (!enabled) return;
      const safe = Math.max(1, next);
      if (safe !== 1 && !canJumpToPage(safe)) return;
      if (controlledPage === undefined) setInternalPage(safe);
      onPageChange?.(safe);
    },
    [canJumpToPage, controlledPage, enabled, onPageChange]
  );

  const setPageSize = useCallback(
    (next: number) => {
      if (!enabled) return;
      const clamped = Math.max(1, Math.min(maxPerPage, next));
      if (controlledPageSize === undefined) setInternalSize(clamped);
      if (controlledPage === undefined) setInternalPage(1);
      onPageSizeChange?.(clamped);
    },
    [controlledPage, controlledPageSize, enabled, maxPerPage, onPageSizeChange]
  );

  const nextPage = useCallback(() => {
    if (!enabled || !hasNext) return;
    setCurrentPage(currentPage + 1);
  }, [currentPage, enabled, hasNext, setCurrentPage]);

  const prevPage = useCallback(() => {
    if (!enabled || currentPage <= 1) return;
    setCurrentPage(currentPage - 1);
  }, [currentPage, enabled, setCurrentPage]);

  const resetToFirstPage = useCallback(() => {
    if (!enabled) return;
    if (controlledPage === undefined) setInternalPage(1);
    onPageChange?.(1);
  }, [controlledPage, enabled, onPageChange]);

  if (!enabled) {
    return {
      enabled: false,
      state: {
        currentPage: 1,
        pageSize: initialPageSize,
        pageCount: 1,
        total: 0,
        totalIncluded: false,
        hasNext: false,
        cachedPages: [1],
      },
      actions: {
        setCurrentPage: () => {},
        setPageSize: () => {},
        nextPage: () => {},
        prevPage: () => {},
        resetToFirstPage: () => {},
        canJumpToPage: () => false,
      },
    };
  }

  return {
    enabled: true,
    state: {
      currentPage,
      pageSize,
      pageCount,
      total,
      totalIncluded,
      hasNext,
      cachedPages,
    },
    actions: {
      setCurrentPage,
      setPageSize,
      nextPage,
      prevPage,
      resetToFirstPage,
      canJumpToPage,
    },
  };
}
