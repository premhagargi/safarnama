"use client";

/**
 * The itinerary editor's document and its autosave. Same contract as the
 * newsletter editor: edits apply at once, a save follows 800 ms after the last
 * change, one save at a time, the server refuses a stale version (409) and we
 * stop and ask, and a retry of the same content reuses its idempotency key.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { errorMessage } from "@/lib/admin/ui/errors";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import type { PlanDay } from "@/lib/itinerary/days";
import type { ItineraryDetail } from "@/lib/itinerary/types";
import { itineraryApi } from "./api";

export type Doc = {
  title: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  startDate: string;
  travellers: number;
  intro: string;
  plan: PlanDay[];
  included: string[];
  excluded: string[];
  priceTotal: string; // rupees as typed
  priceNote: string;
  validUntil: string;
};
export type SaveState = "saved" | "pending" | "saving" | "error" | "conflict" | "locked";

export const pickDoc = (d: ItineraryDetail): Doc => ({
  title: d.title,
  customerName: d.customerName,
  customerEmail: d.customerEmail,
  customerPhone: d.customerPhone,
  startDate: d.startDate ?? "",
  travellers: d.travellers,
  intro: d.intro,
  plan: d.plan,
  included: d.included,
  excluded: d.excluded,
  priceTotal: d.priceTotal === null ? "" : String(d.priceTotal),
  priceNote: d.priceNote,
  validUntil: d.validUntil ?? "",
});

/** A price is sent only once it reads as rupees; anything else waits on screen with a hint. */
export const priceProblem = (v: string) =>
  v.trim() === "" || /^\d{1,8}(\.\d{1,2})?$/.test(v.trim().replace(/,/g, "")) ? null : "Use a rupee amount, like 54000";

export function useItineraryDoc(initial: ItineraryDetail) {
  const [doc, setDoc] = useState<Doc>(() => pickDoc(initial));
  const [detail, setDetail] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);

  const docRef = useRef(doc);
  const version = useRef(initial.version);
  const savedJson = useRef(JSON.stringify(pickDoc(initial)));
  const inFlight = useRef<Promise<ItineraryDetail | null> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blocked = useRef(false);
  const intent = useIntentKey();
  const detailRef = useRef(detail);
  useEffect(() => {
    detailRef.current = detail;
  }, [detail]);

  const dirty = () => JSON.stringify(docRef.current) !== savedJson.current;

  const saveOnce = useCallback(async (): Promise<ItineraryDetail | null> => {
    if (blocked.current) return null;
    const snapshot = docRef.current;
    const json = JSON.stringify(snapshot);
    if (json === savedJson.current) {
      setState("saved");
      return null;
    }
    const { title, priceTotal, startDate, validUntil, ...rest } = snapshot;
    const price = priceTotal.trim().replace(/,/g, "");
    const body = {
      version: version.current,
      ...rest,
      // A blank title or a half-typed price stays on screen but isn't sent.
      ...(title.trim() ? { title } : {}),
      ...(priceProblem(priceTotal) ? {} : { priceTotal: price === "" ? null : price }),
      startDate: startDate || null,
      validUntil: validUntil || null,
    };
    setState("saving");
    setError(null);
    try {
      const { itinerary } = await itineraryApi.save(initial.id, body, intent.keyFor(body));
      intent.reset();
      version.current = itinerary.version;
      savedJson.current = json;
      toast.dismiss(`autosave-${initial.id}`);
      setDetail(itinerary);
      setState(dirty() ? "pending" : "saved");
      return itinerary;
    } catch (e) {
      if (e instanceof ApiError && e.code === "VERSION_CONFLICT") {
        blocked.current = true;
        setState("conflict");
      } else if (e instanceof ApiError && e.code === "NOT_EDITABLE") {
        blocked.current = true;
        setState("locked");
      } else {
        setState("error");
        setError(errorMessage(e, "Couldn't save your latest changes."));
        // One toast per editor, replaced rather than stacked while typing goes on.
        // An ended sign-in asks for the password over the editor; the text stays here.
        toastError("Your latest changes aren't saved", e, {
          id: `autosave-${initial.id}`,
          state: "They're still on screen. Press Retry save at the top, or keep editing and it tries again.",
        });
      }
      throw e;
    }
  }, [initial.id, intent]);

  const flush = useCallback(async (): Promise<ItineraryDetail> => {
    if (timer.current) clearTimeout(timer.current);
    let latest: ItineraryDetail | null = null;
    for (let i = 0; i < 4; i++) {
      if (inFlight.current) await inFlight.current.catch(() => null);
      if (!dirty()) break;
      inFlight.current = saveOnce();
      try {
        latest = (await inFlight.current) ?? latest;
      } finally {
        inFlight.current = null;
      }
    }
    if (dirty()) throw new Error("Your latest changes aren't saved yet.");
    return latest ?? detailRef.current;
  }, [saveOnce]);

  const schedule = useCallback(() => {
    if (blocked.current) return;
    setState((s) => (s === "saving" ? s : "pending"));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush().catch(() => {}), 800);
  }, [flush]);

  const update = useCallback(
    (patch: Partial<Doc> | ((d: Doc) => Partial<Doc>)) => {
      setDoc((prev) => {
        const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
        docRef.current = next;
        return next;
      });
      schedule();
    },
    [schedule]
  );

  const setPlan = useCallback((fn: (p: PlanDay[]) => PlanDay[]) => update((d) => ({ plan: fn(d.plan) })), [update]);

  const replaceAll = useCallback((it: ItineraryDetail) => {
    blocked.current = false;
    version.current = it.version;
    savedJson.current = JSON.stringify(pickDoc(it));
    docRef.current = pickDoc(it);
    setDoc(pickDoc(it));
    setDetail(it);
    setState("saved");
  }, []);

  const loadLatest = useCallback(async () => {
    const { itinerary } = await itineraryApi.get(initial.id);
    replaceAll(itinerary);
  }, [initial.id, replaceAll]);

  const keepMine = useCallback(async () => {
    const { itinerary } = await itineraryApi.get(initial.id);
    version.current = itinerary.version;
    blocked.current = false;
    await flush();
  }, [flush, initial.id]);

  /** Changes that don't come from typing (send, archive, new link). */
  const accept = useCallback((it: ItineraryDetail) => {
    version.current = it.version;
    setDetail(it);
    if (it.status === "ACCEPTED" || it.status === "DECLINED") blocked.current = true;
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty() || inFlight.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flush().catch(() => {});
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("keydown", onKey);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  return { doc, detail, state, error, update, setPlan, flush, retry: () => void flush().catch(() => {}), loadLatest, keepMine, accept, replaceAll };
}
