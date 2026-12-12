"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Feedback = "idle" | "done" | "failed";

/**
 * Shows a button's result for a moment (a drawn tick, or an alert mark), then
 * returns it to rest. Call `succeed()` / `fail()` from a mutation's callbacks
 * and pass `done` / `failed` to <Button>. A plain-language error message is
 * still shown next to the form; the mark only tells the eye where to look.
 */
export function useFeedbackFlash(doneMs = 1400, failedMs = 1800) {
  const [state, setState] = useState<Feedback>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (next: Exclude<Feedback, "idle">) => {
      if (timer.current) clearTimeout(timer.current);
      setState(next);
      timer.current = setTimeout(() => setState("idle"), next === "done" ? doneMs : failedMs);
    },
    [doneMs, failedMs]
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const succeed = useCallback(() => show("done"), [show]);
  const fail = useCallback(() => show("failed"), [show]);
  return { done: state === "done", failed: state === "failed", succeed, fail };
}

/** Success-only shorthand. */
export function useDoneFlash(ms = 1400): { done: boolean; flash: () => void } {
  const { done, succeed } = useFeedbackFlash(ms);
  return { done, flash: succeed };
}
