/** Extracts a JSON payload from raw AI replies that may include markdown fences or prose. */
import type { SkAiExtractResult } from "./types";

function stripBom(input: string): string {
  return input.replace(/^\uFEFF/, "").trim();
}

function tryParseJson(candidate: string): { ok: true; value: unknown } | { ok: false; err: unknown } {
  try {
    return { ok: true, value: JSON.parse(candidate) };
  } catch (err) {
    return { ok: false, err };
  }
}

function extractBalancedJson(text: string): { candidate: string; truncated: boolean } | null {
  const startObj = text.indexOf("{");
  const startArr = text.indexOf("[");
  let start = -1;
  if (startObj !== -1 && startArr !== -1) {
    start = Math.min(startObj, startArr);
  } else {
    start = Math.max(startObj, startArr);
  }
  if (start === -1) return null;

  const opener = text[start];
  const closer = opener === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === opener) {
      depth += 1;
    } else if (ch === closer) {
      depth -= 1;
      if (depth === 0) {
        return { candidate: text.slice(start, i + 1), truncated: false };
      }
    }
  }

  return { candidate: text.slice(start), truncated: true };
}

export function skExtractJson(rawReply: string, isAr = true): SkAiExtractResult {
  const cleaned = stripBom(rawReply ?? "");
  if (!cleaned) {
    return {
      ok: false,
      errorCode: "EMPTY_INPUT",
      errorMessage: isAr ? "الرد فارغ. الصق رد الذكاء الاصطناعي أولاً." : "Reply is empty. Paste the AI response first.",
    };
  }

  // 1. Direct JSON parse (ideal case: pure JSON reply)
  const direct = tryParseJson(cleaned);
  if (direct.ok) {
    return { ok: true, data: direct.value, rawJson: cleaned };
  }

  // 2. Check fenced markdown code blocks (prefer ```json blocks first)
  const fenceRegex = /```(?:json|JSON)?\s*([\s\S]*?)```/g;
  const fencedMatches: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(cleaned)) !== null) {
    if (match[1]?.trim()) {
      fencedMatches.push(match[1].trim());
    }
  }

  for (const block of fencedMatches) {
    const parsed = tryParseJson(block);
    if (parsed.ok) {
      return { ok: true, data: parsed.value, rawJson: block };
    }
    const balancedInFence = extractBalancedJson(block);
    if (balancedInFence && !balancedInFence.truncated) {
      const inner = tryParseJson(balancedInFence.candidate);
      if (inner.ok) {
        return { ok: true, data: inner.value, rawJson: balancedInFence.candidate };
      }
    }
  }

  // Handle unclosed markdown fence (truncated reply)
  if (/```(?:json|JSON)?/.test(cleaned) && fencedMatches.length === 0) {
    const afterFence = cleaned.replace(/^[\s\S]*?```(?:json|JSON)?\s*/, "");
    const balanced = extractBalancedJson(afterFence);
    if (balanced?.truncated) {
      return {
        ok: false,
        rawJson: balanced.candidate,
        errorCode: "TRUNCATED_JSON",
        errorMessage: isAr
          ? "يبدو أن كتلة JSON ناقصة أو مقطوعة قبل إغلاق الأقواس."
          : "The JSON block appears incomplete or truncated before closing brackets.",
      };
    }
  }

  // 3. Scan for balanced JSON object/array surrounded by prose
  const balanced = extractBalancedJson(cleaned);
  if (!balanced) {
    return {
      ok: false,
      errorCode: "NO_JSON_FOUND",
      errorMessage: isAr
        ? "لم يُعثر على كتلة JSON صالحة داخل الرد."
        : "No valid JSON block was found in the response.",
    };
  }

  if (balanced.truncated) {
    return {
      ok: false,
      rawJson: balanced.candidate,
      errorCode: "TRUNCATED_JSON",
      errorMessage: isAr
        ? "كتلة JSON غير مكتملة أو مقطوعة. اطلب من الوكيل إعادة إرسالها كاملة."
        : "The JSON block is incomplete or truncated. Ask the model to resend it in full.",
    };
  }

  const parsedBalanced = tryParseJson(balanced.candidate);
  if (parsedBalanced.ok) {
    return { ok: true, data: parsedBalanced.value, rawJson: balanced.candidate };
  }

  return {
    ok: false,
    rawJson: balanced.candidate,
    errorCode: "INVALID_JSON",
    errorMessage: isAr
      ? `صيغة JSON غير صالحة: ${String((parsedBalanced.err as Error)?.message ?? parsedBalanced.err)}`
      : `Invalid JSON syntax: ${String((parsedBalanced.err as Error)?.message ?? parsedBalanced.err)}`,
  };
}
