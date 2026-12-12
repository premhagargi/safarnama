"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * The record open in a list page's drawer, kept in `?open=` so drawers can be
 * deep-linked (from a customer's timeline, the dashboard, a shared URL).
 */
export function useOpenParam(): [string | null, (value: string | null) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const open = searchParams.get("open");

  const setOpen = useCallback(
    (value: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value) next.set("open", value);
      else next.delete("open");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  return [open, setOpen];
}
