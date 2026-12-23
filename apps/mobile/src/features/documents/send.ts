import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { api, ApiError, explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { toast } from "~/ui/toast";
import { attach, type Picked } from "./files";

export type Wrong = { field: string; text: string } | null;

/** Sends one form with its file. Sending the same one again replaces it, so a retry is always safe. */
export function useSend(done: () => void) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  /** Null when it went, or what to fix. */
  const send = async (path: string, fields: Record<string, string>, file: Pick<Picked, "uri" | "name" | "mime">): Promise<Wrong> => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    try {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.append(k, v);
      await attach(form, "file", file);
      await api(path, { form, timeoutMs: 90_000 });
      haptic.done();
      await client.invalidateQueries({ queryKey: ["mine", "docs"] });
      toast("Sent. We’re checking it.");
      done();
      return null;
    } catch (e) {
      haptic.fix();
      const field = e instanceof ApiError && e.code?.startsWith("FIELD_") ? e.code.slice(6) : "form";
      return { field, text: explain(e) };
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { send, busy };
}
