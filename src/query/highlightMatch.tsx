/** Safe JSX text highlighter supporting Arabic normalization (zero raw HTML injection). */
import React from "react";
import { normalizeArabicText } from "../../shared/tableRegistry";

/** Highlights the first normalized match inside `text` using safe React <mark> nodes. */
export function renderHighlightedText(text: string, query: string): React.ReactNode {
  if (!text) return text;
  const normQ = normalizeArabicText(query);
  if (!normQ) return text;

  // Build normalized string alongside original character index span map
  let normStr = "";
  const charStarts: number[] = [];
  const charEnds: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const normCh = normalizeArabicText(ch);
    if (!normCh) continue;
    for (const c of normCh) {
      normStr += c;
      charStarts.push(i);
      charEnds.push(i + 1);
    }
  }

  const idx = normStr.indexOf(normQ);
  if (idx === -1) return text;

  const startOrig = charStarts[idx];
  const endOrig = charEnds[idx + normQ.length - 1];
  if (startOrig === undefined || endOrig === undefined) return text;

  return (
    <>
      {text.slice(0, startOrig)}
      <mark className="bg-amber-200/80 text-slate-900 rounded-sm px-0.5 font-semibold">
        {text.slice(startOrig, endOrig)}
      </mark>
      {text.slice(endOrig)}
    </>
  );
}
