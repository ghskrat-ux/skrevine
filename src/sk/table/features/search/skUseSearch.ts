/** Independent debounced global search hook enforcing maxQChars. */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SkFeatureResult } from "../../core/types";

export interface SkUseSearchOptions {
  enabled?: boolean;
  debounceMs?: number;
  maxChars?: number;
  initialQuery?: string;
}

export interface SkSearchState {
  query: string;
  debouncedQuery: string;
}

export interface SkSearchActions {
  setQuery: (q: string) => void;
  clearQuery: () => void;
}

const DISABLED_STATE: SkSearchState = { query: "", debouncedQuery: "" };
const DISABLED_ACTIONS: SkSearchActions = {
  setQuery: () => {},
  clearQuery: () => {},
};

export function skUseSearch({
  enabled = true,
  debounceMs = 300,
  maxChars = 100,
  initialQuery = "",
}: SkUseSearchOptions = {}): SkFeatureResult<SkSearchState, SkSearchActions> {
  const [query, setQueryRaw] = useState<string>(initialQuery.slice(0, maxChars));
  const [debouncedQuery, setDebouncedQuery] = useState<string>(initialQuery.trim().slice(0, maxChars));

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim().slice(0, maxChars));
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [debounceMs, enabled, maxChars, query]);

  const setQuery = useCallback(
    (next: string) => {
      if (!enabled) return;
      setQueryRaw(next.slice(0, maxChars));
    },
    [enabled, maxChars]
  );

  const clearQuery = useCallback(() => {
    if (!enabled) return;
    setQueryRaw("");
    setDebouncedQuery("");
  }, [enabled]);

  const state = useMemo<SkSearchState>(
    () => (enabled ? { query, debouncedQuery } : DISABLED_STATE),
    [debouncedQuery, enabled, query]
  );

  const actions = useMemo<SkSearchActions>(
    () => (enabled ? { setQuery, clearQuery } : DISABLED_ACTIONS),
    [clearQuery, enabled, setQuery]
  );

  return useMemo(() => ({ enabled, state, actions }), [actions, enabled, state]);
}
