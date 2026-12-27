"use client";

import { useCallback, useState } from "react";

const PREFIX = "oxd.crm.draft.";

function read(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(PREFIX + key) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, value: string): void {
  try {
    if (value) window.sessionStorage.setItem(PREFIX + key, value);
    else window.sessionStorage.removeItem(PREFIX + key);
  } catch {
    /* storage full or blocked: the draft still lives in state */
  }
}

/**
 * A text draft that outlives closing the panel it was typed in (a ticket reply,
 * a note), for as long as this browser tab is open. Setting it to "" forgets it.
 */
export function useSessionDraft(key: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => read(key));
  const update = useCallback(
    (next: string) => {
      setValue(next);
      write(key, next);
    },
    [key]
  );
  return [value, update];
}
