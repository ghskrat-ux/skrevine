/** Toolbar create record button rendered only when create permission is allowed. */
import React from "react";
import { Plus } from "lucide-react";

export interface SkCreateButtonProps {
  enabled?: boolean;
  onClick: () => void;
  label?: string;
  isAr?: boolean;
}

export const SkCreateButton: React.FC<SkCreateButtonProps> = ({
  enabled = true,
  onClick,
  label,
  isAr = true,
}) => {
  if (!enabled) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="sk-touch-target inline-flex items-center gap-1.5 px-3 py-1.5 sk-text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
    >
      <Plus className="w-3.5 h-3.5 shrink-0" />
      <span>{label ?? (isAr ? "إنشاء جديد" : "Create")}</span>
    </button>
  );
};
