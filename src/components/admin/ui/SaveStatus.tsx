"use client";

import { Icon } from "./Icon";
import { Spinner } from "./Spinner";

export type SaveState = "saved" | "pending" | "saving" | "error" | "conflict" | "locked";

const SAVE_COPY: Record<SaveState, string> = {
  saved: "Saved",
  pending: "Editing",
  saving: "Saving",
  error: "Not saved",
  conflict: "Not saved",
  locked: "Locked",
};

/** Fixed width so the header never moves as the state changes. */
export function SaveStatus({ state, error, onRetry }: { state: SaveState; error?: string | null; onRetry: () => void }) {
  return (
    <span className="inline-flex w-[6.5rem] items-center justify-end gap-1.5 text-xs text-stone-500" aria-live="polite">
      {state === "saving" ? (
        <Spinner size={12} />
      ) : state === "saved" ? (
        <Icon name="check" size={13} className="oxd-pop-in text-emerald-600" />
      ) : state === "error" ? (
        <Icon name="alert" size={13} className="text-red-600" />
      ) : null}
      {state === "error" ? (
        <button type="button" onClick={onRetry} title={error ?? undefined} className="font-medium text-red-700 underline underline-offset-2">
          Retry save
          {error && <span className="sr-only">. {error}</span>}
        </button>
      ) : (
        <span>{SAVE_COPY[state]}</span>
      )}
    </span>
  );
}

