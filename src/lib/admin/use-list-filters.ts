"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export interface UseListFiltersOptions<TFilters extends Record<string, string>> {
  /** Default values for every filter field (e.g. `{ status: "all" }`). */
  defaultFilters: TFilters;
  defaultPageSize?: number;
  debounceMs?: number;
}

/**
 * Shared list filter state for admin CRM pages:
 * - 300ms debounced search string (immediate `searchInput` for input, `debouncedSearch` for queries)
 * - URL-synced pagination and filter values so refresh/back preserves state
 * - Single `resetFilters()` helper
 */
export function useListFilters<TFilters extends Record<string, string>>({
  defaultFilters,
  defaultPageSize = 25,
  debounceMs = 300,
}: UseListFiltersOptions<TFilters>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const defaultsKey = JSON.stringify(defaultFilters);
  const stableDefaults = useMemo(
    () => JSON.parse(defaultsKey) as TFilters,
    [defaultsKey]
  );

  // Derive current state directly from URL searchParams
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.max(1, Number(searchParams.get("limit")) || defaultPageSize);
  const urlSearch = searchParams.get("q") ?? "";

  const filters = useMemo(() => {
    const out = { ...stableDefaults };
    for (const key of Object.keys(stableDefaults) as Array<keyof TFilters>) {
      const val = searchParams.get(String(key));
      if (val !== null && val !== "") {
        out[key] = val as TFilters[keyof TFilters];
      }
    }
    return out;
  }, [stableDefaults, searchParams]);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);

  // Sync local input when URL changes externally (e.g., browser back/forward or reset)
  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
  }

  const updateUrlParams = useCallback(
    (mutator: (sp: URLSearchParams) => void) => {
      const next = new URLSearchParams(searchParams.toString());
      mutator(next);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  // Debounce pushing searchInput -> URL ?q=... (resets page to 1)
  useEffect(() => {
    const trimmedInput = searchInput.trim();
    const trimmedUrl = urlSearch.trim();
    if (trimmedInput === trimmedUrl) return;

    const timer = setTimeout(() => {
      updateUrlParams((sp) => {
        if (trimmedInput) {
          sp.set("q", trimmedInput);
        } else {
          sp.delete("q");
        }
        sp.delete("page");
      });
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, debounceMs, updateUrlParams]);

  const setSearchQuery = useCallback((val: string) => {
    setSearchInput(val);
  }, []);

  const setFilter = useCallback(
    <K extends keyof TFilters>(key: K, value: string) => {
      updateUrlParams((sp) => {
        if (!value || value === stableDefaults[key]) {
          sp.delete(String(key));
        } else {
          sp.set(String(key), value);
        }
        sp.delete("page");
      });
    },
    [stableDefaults, updateUrlParams]
  );

  const setPage = useCallback(
    (nextPage: number) => {
      updateUrlParams((sp) => {
        if (nextPage <= 1) {
          sp.delete("page");
        } else {
          sp.set("page", String(nextPage));
        }
      });
    },
    [updateUrlParams]
  );

  const setPageSize = useCallback(
    (nextSize: number) => {
      updateUrlParams((sp) => {
        if (nextSize === defaultPageSize) {
          sp.delete("limit");
        } else {
          sp.set("limit", String(nextSize));
        }
        sp.delete("page");
      });
    },
    [defaultPageSize, updateUrlParams]
  );

  const resetFilters = useCallback(() => {
    setSearchInput("");
    updateUrlParams((sp) => {
      sp.delete("q");
      sp.delete("page");
      sp.delete("limit");
      for (const key of Object.keys(stableDefaults)) {
        sp.delete(key);
      }
    });
  }, [stableDefaults, updateUrlParams]);

  return {
    page,
    pageSize,
    searchInput,
    debouncedSearch: urlSearch.trim(),
    filters,
    setSearchQuery,
    setFilter,
    setPage,
    setPageSize,
    resetFilters,
  };
}
