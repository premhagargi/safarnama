"use client";

/**
 * The editor's document and its autosave.
 *
 * - Edits apply locally at once; a save follows 800 ms after the last change.
 * - One save is in flight at a time. Changes made meanwhile go in the next one.
 * - Each save sends the whole document with the version it was based on. The
 *   server answers 409 if someone else saved in between, and we stop and ask
 *   instead of overwriting their work.
 * - A retry of the same content reuses its idempotency key, so a save that
 *   timed out but landed is not applied twice.
 * - `flush()` saves now and resolves with the saved detail; sending and test
 *   sends call it first so they always use what's on screen.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { errorMessage } from "@/lib/admin/ui/errors";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import type { NewsletterBlock } from "@/lib/newsletter/blocks";
import { newsletterApi } from "../api";
import type { NewsletterDetail } from "../types";

export type Doc = { name: string; subject: string; preheader: string; audience: string; blocks: NewsletterBlock[] };
export type SaveState = "saved" | "pending" | "saving" | "error" | "conflict" | "locked";

const pick = (d: NewsletterDetail): Doc => ({ name: d.name, subject: d.subject, preheader: d.preheader, audience: d.audience, blocks: d.blocks });

export function useNewsletterDoc(initial: NewsletterDetail) {
  const [doc, setDoc] = useState<Doc>(() => pick(initial));
  const [detail, setDetail] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);

  const docRef = useRef(doc);
  const version = useRef(initial.version);
  const savedJson = useRef(JSON.stringify(pick(initial)));
  const inFlight = useRef<Promise<NewsletterDetail | null> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blocked = useRef(false);
  const intent = useIntentKey();
  const detailRef = useRef(detail);
  useEffect(() => {
    detailRef.current = detail;
  }, [detail]);

  const dirty = () => JSON.stringify(docRef.current) !== savedJson.current;

  const saveOnce = useCallback(async (): Promise<NewsletterDetail | null> => {
    if (blocked.current) return null;
    const snapshot = docRef.current;
    const json = JSON.stringify(snapshot);
    if (json === savedJson.current) {
      setState("saved");
      return null;
    }
    // A blank name is kept on screen while typing but never sent; the server needs one.
    const { name, ...rest } = snapshot;
    const body = { version: version.current, ...rest, ...(name.trim() ? { name } : {}) };
    setState("saving");
    setError(null);
    try {
      const { newsletter } = await newsletterApi.save(initial.id, body, intent.keyFor(body));
      intent.reset();
      version.current = newsletter.version;
      savedJson.current = json;
      toast.dismiss(`autosave-${initial.id}`);
      setDetail(newsletter);
      setState(dirty() ? "pending" : "saved");
      return newsletter;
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

  /** Saves until what's on screen is stored, one request at a time. */
  const flush = useCallback(async (): Promise<NewsletterDetail> => {
    if (timer.current) clearTimeout(timer.current);
    let latest: NewsletterDetail | null = null;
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

  const setBlocks = useCallback((fn: (b: NewsletterBlock[]) => NewsletterBlock[]) => update((d) => ({ blocks: fn(d.blocks) })), [update]);

  /** After a conflict: take the stored version and drop local edits. */
  const loadLatest = useCallback(async () => {
    const { newsletter } = await newsletterApi.get(initial.id);
    blocked.current = false;
    version.current = newsletter.version;
    savedJson.current = JSON.stringify(pick(newsletter));
    docRef.current = pick(newsletter);
    setDoc(pick(newsletter));
    setDetail(newsletter);
    setState("saved");
  }, [initial.id]);

  /** After a conflict: keep what's on screen and save it over the stored version. */
  const keepMine = useCallback(async () => {
    const { newsletter } = await newsletterApi.get(initial.id);
    version.current = newsletter.version;
    blocked.current = false;
    await flush();
  }, [flush, initial.id]);

  /** Server-side changes that don't come from typing (schedule, archive). */
  const accept = useCallback((n: NewsletterDetail) => {
    version.current = n.version;
    setDetail(n);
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

  return { doc, detail, state, error, update, setBlocks, flush, retry: () => void flush().catch(() => {}), loadLatest, keepMine, accept };
}
