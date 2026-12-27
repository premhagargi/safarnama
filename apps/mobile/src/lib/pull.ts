import { isCancelledError, onlineManager } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "~/ui/toast";
import { ApiError, explain } from "./api";

const OFFLINE = "You’re offline. This is what was saved on your phone.";

/** What a refresh that didn't get through says. What was on screen stays. */
function refreshTrouble(error: unknown): string {
  if (error instanceof ApiError && error.offline) return OFFLINE;
  return `We couldn’t refresh. ${explain(error)}`;
}

/**
 * Pull to refresh. `run` should throw when it fails (`refetch({ throwOnError: true })`),
 * so the guest hears about it instead of watching the spinner stop as if all was well.
 */
export function usePull(run: () => Promise<unknown>) {
  const [pulling, setPulling] = useState(false);
  const refresh = async () => {
    if (pulling) return;
    // With no signal a refetch waits for one, and the spinner would turn until then.
    if (!onlineManager.isOnline()) {
      toast(OFFLINE);
      return;
    }
    setPulling(true);
    try {
      await run();
    } catch (e) {
      // Another refresh took its place, which isn't a failure.
      if (!isCancelledError(e)) toast(refreshTrouble(e));
    } finally {
      setPulling(false);
    }
  };
  return { pulling, refresh: () => void refresh() };
}
