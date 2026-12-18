/** ResourceDefinition types, defaults, and skUseResourceDefinition hook. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { SkFieldDefinition, SkResourceDefinition } from "../core/types";

export const DEFAULT_SK_LIMITS = {
  maxPerPage: 200,
  defaultPerPage: 25,
  maxSort: 3,
  maxFilterConditions: 10,
  maxQChars: 100,
  maxBatchOps: 100,
} as const;

const definitionCache = new Map<string, SkResourceDefinition>();

export function skClearResourceDefinitionCache(): void {
  definitionCache.clear();
}

export function skIsFieldReadable(field?: SkFieldDefinition): boolean {
  return field ? field.read !== false : true;
}

export function skIsFieldWritable(field?: SkFieldDefinition): boolean {
  return field ? field.write !== false : true;
}

export interface SkUseResourceDefinitionOptions {
  resource?: string;
  inlineDefinition?: SkResourceDefinition;
  apiUrl?: string;
  getHeaders?: () => Record<string, string>;
  cacheKey?: string;
}

export function skUseResourceDefinition({
  resource,
  inlineDefinition,
  apiUrl = "/api",
  getHeaders,
  cacheKey = "",
}: SkUseResourceDefinitionOptions = {}) {
  const fullKey = resource ? `${resource}:${cacheKey}` : "";
  const [definition, setDefinition] = useState<SkResourceDefinition | undefined>(() => {
    if (inlineDefinition) return inlineDefinition;
    if (fullKey && definitionCache.has(fullKey)) return definitionCache.get(fullKey);
    return undefined;
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const getHeadersRef = useRef(getHeaders);
  getHeadersRef.current = getHeaders;

  const inlineSig = inlineDefinition ? JSON.stringify(inlineDefinition) : "";
  const inlineDefRef = useRef(inlineDefinition);
  inlineDefRef.current = inlineDefinition;

  const fetchDefinition = useCallback(async () => {
    const inlineDef = inlineDefRef.current;
    if (inlineDef) {
      setDefinition((prev) => (JSON.stringify(prev) === inlineSig ? prev : inlineDef));
      return;
    }
    if (!resource) {
      setDefinition((prev) => (prev === undefined ? prev : undefined));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const headers = getHeadersRef.current?.() ?? {};
      const res = await fetch(`${apiUrl}/resources/${encodeURIComponent(resource)}`, {
        headers: {
          Accept: "application/json",
          ...headers,
        },
      });
      if (!res.ok) {
        throw new Error(`Failed to load definition for ${resource}`);
      }
      const json = await res.json();
      const def = (json?.ok ? json.data : json) as SkResourceDefinition;
      if (def && def.fields) {
        definitionCache.set(fullKey, def);
        setDefinition(def);
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, fullKey, inlineSig, resource]);

  useEffect(() => {
    const inlineDef = inlineDefRef.current;
    if (inlineDef) {
      setDefinition((prev) => (JSON.stringify(prev) === inlineSig ? prev : inlineDef));
      return;
    }
    if (!resource) {
      setDefinition((prev) => (prev === undefined ? prev : undefined));
      return;
    }
    const cached = definitionCache.get(fullKey);
    if (cached) {
      setDefinition((prev) => (prev === cached ? prev : cached));
      return;
    }
    void fetchDefinition();
  }, [fetchDefinition, fullKey, inlineSig, resource]);

  return {
    definition: inlineDefinition ?? definition,
    loading,
    error,
    refetch: fetchDefinition,
  };
}
