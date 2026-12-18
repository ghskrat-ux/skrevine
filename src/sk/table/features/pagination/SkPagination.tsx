/** Pagination UI showing total only when requested and disabling uncached page jumps. */
import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface SkPaginationProps {
  enabled?: boolean;
  currentPage: number;
  pageSize: number;
  total: number;
  totalIncluded?: boolean;
  hasNext?: boolean;
  cachedPages?: number[];
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  isAr?: boolean;
}

export const SkPagination: React.FC<SkPaginationProps> = ({
  enabled = true,
  currentPage,
  pageSize,
  total,
  totalIncluded = true,
  hasNext,
  cachedPages,
  pageSizeOptions = [5, 10, 25, 50, 100, 200],
  onPageChange,
  onPageSizeChange,
  isAr = true,
}) => {
  const safePage = Math.max(1, currentPage);
  const pageCount = totalIncluded
    ? Math.max(1, Math.ceil(total / Math.max(1, pageSize)))
    : Math.max(safePage + (hasNext ? 1 : 0), ...(cachedPages ?? [1]), 1);

  const canGoNext = totalIncluded ? safePage < pageCount : Boolean(hasNext);
  const startItem = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = totalIncluded ? Math.min(total, safePage * pageSize) : safePage * pageSize;

  const pageNumbers = useMemo(() => {
    if (pageCount <= 5) {
      return Array.from({ length: pageCount }, (_, i) => i + 1);
    }
    const items: Array<number | "dots"> = [1];
    const left = Math.max(2, safePage - 1);
    const right = Math.min(pageCount - 1, safePage + 1);

    if (left > 2) items.push("dots");
    for (let p = left; p <= right; p++) items.push(p);
    if (right < pageCount - 1) items.push("dots");
    items.push(pageCount);
    return items;
  }, [pageCount, safePage]);

  if (!enabled) return null;

  const isPageJumpAllowed = (page: number): boolean => {
    if (!cachedPages) return true;
    if (page === 1 || page === safePage) return true;
    if (page === safePage - 1 && safePage > 1) return true;
    if (page === safePage + 1 && canGoNext) return true;
    return cachedPages.includes(page);
  };

  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full sk-text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
        <span className="font-medium text-slate-700">
          {totalIncluded
            ? isAr
              ? `${startItem}–${endItem} من ${total}`
              : `${startItem}–${endItem} of ${total}`
            : isAr
            ? `صفحة ${safePage}`
            : `Page ${safePage}`}
        </span>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>{isAr ? "عرض:" : "Rows:"}</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label={isAr ? "حجم الصفحة" : "Page size"}
              className="px-2 py-1 sk-text-xs font-mono bg-white border border-slate-200 rounded-md text-slate-800"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label={isAr ? "الصفحة السابقة" : "Previous page"}
          className="sk-touch-target inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
        >
          <PrevIcon className="w-3.5 h-3.5" />
          <span>{isAr ? "السابق" : "Prev"}</span>
        </button>

        <div className="hidden sm:flex items-center gap-1">
          {pageNumbers.map((item, idx) =>
            item === "dots" ? (
              <span key={`dots-${idx}`} className="px-1.5 text-slate-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                disabled={!isPageJumpAllowed(item)}
                onClick={() => onPageChange(item)}
                aria-current={item === safePage ? "page" : undefined}
                title={
                  !isPageJumpAllowed(item)
                    ? isAr
                      ? "الصفحة غير مخزنة بالمؤشر بعد"
                      : "Page cursor not cached yet"
                    : undefined
                }
                className={`min-w-8 h-8 px-2 rounded-md font-mono sk-text-xs tabular-nums border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                  item === safePage
                    ? "bg-slate-900 border-slate-900 text-white font-semibold"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {item}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => onPageChange(safePage + 1)}
          aria-label={isAr ? "الصفحة التالية" : "Next page"}
          className="sk-touch-target inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
        >
          <span>{isAr ? "التالي" : "Next"}</span>
          <NextIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
