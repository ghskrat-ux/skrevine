import React, { useState } from "react";
import { Check, Code2, Copy } from "lucide-react";

interface CodeNoteProps {
  title: string;
  endpoint?: string;
  code: string;
}

export const CodeNote: React.FC<CodeNoteProps> = ({ title, endpoint, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="border border-slate-200 rounded-lg bg-white overflow-hidden max-w-full min-w-0">
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 sm:px-3 border-b border-slate-200 bg-slate-50 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Code2 className="w-4 h-4 text-slate-500 shrink-0" />
          <span className="sk-text-xs font-semibold text-slate-700 truncate">{title}</span>
          {endpoint && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span dir="ltr" className="sk-text-xs font-mono text-sky-700 truncate">
                {endpoint}
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 sk-text-xs font-medium text-slate-600 hover:text-slate-900 rounded border border-slate-200 bg-white transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? "تم النسخ" : "نسخ"}</span>
        </button>
      </div>
      <pre
        dir="ltr"
        className="p-2.5 sm:p-3 max-w-full sk-text-xs leading-relaxed font-mono text-slate-800 bg-slate-50/50 overflow-x-auto text-left"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
};
