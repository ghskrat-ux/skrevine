/** Toolbar button trigger for copy/paste AI assist (shown only when tasks and data exist). */
import React from "react";
import { Sparkles } from "lucide-react";

export interface SkAiAssistButtonProps {
  onClick: () => void;
  hasTasks: boolean;
  rowCount: number;
  disabled?: boolean;
  label?: string;
  isAr?: boolean;
  compact?: boolean;
  className?: string;
}

export const SkAiAssistButton: React.FC<SkAiAssistButtonProps> = ({
  onClick,
  hasTasks,
  rowCount,
  disabled = false,
  label,
  isAr = true,
  compact = false,
  className = "",
}) => {
  if (!hasTasks || rowCount <= 0) return null;

  const text = label ?? (isAr ? "الاستعانة بالذكاء الاصطناعي" : "AI Assist");
  const shortText = isAr ? "ذكاء اصطناعي" : "AI Assist";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={text}
      title={text}
      className={`sk-touch-target sk-focus-ring sk-toolbar-btn inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-lg border border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/50 text-violet-900 dark:text-violet-100 hover:bg-violet-100 dark:hover:bg-violet-900/60 sk-text-xs font-medium whitespace-nowrap disabled:opacity-50 ${className}`}
    >
      <Sparkles className="w-3.5 h-3.5 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
      {!compact && <span>{shortText}</span>}
    </button>
  );
};
