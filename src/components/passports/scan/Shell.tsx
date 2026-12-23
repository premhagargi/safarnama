"use client";
/** The scanning screen's frame: what to do on top, the picture in the middle, the other ways below. Full screen on phones. */
import { useEffect, useId, useRef, type ReactNode } from "react";
import { passportOf } from "@passport/copy";
import type { Mood, Say } from "./words";

const PANEL: Record<Mood, string> = { calm: "bg-paper-50", help: "bg-honey-soft", done: "bg-sage-soft" };

export function Shell({ say, traveller, loading, onClose, corner, children, foot }: { say: Say; traveller?: string; /** Share of the reader that has arrived. */ loading: number | null; onClose(): void; corner?: ReactNode; children: ReactNode; foot: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    // The passport form may be open in a sheet underneath, which listens for the same keys.
    const keep = (e: KeyboardEvent) => e.stopPropagation();
    const cancel = (e: Event) => {
      e.preventDefault();
      close.current();
    };
    dialog.addEventListener("keydown", keep);
    dialog.addEventListener("cancel", cancel);
    return () => {
      dialog.removeEventListener("keydown", keep);
      dialog.removeEventListener("cancel", cancel);
      dialog.close();
      document.body.style.overflow = before;
    };
  }, []);

  return (
    <dialog
      ref={box}
      aria-labelledby={titleId}
      className="oxd-scan fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-night-900 p-0 text-ink outline-none sm:m-auto sm:h-[min(54rem,calc(100dvh-3rem))] sm:w-[27rem] sm:rounded-[28px] short:m-0 short:h-dvh short:w-full short:rounded-none"
    >
      {/* A phone on its side has no height to spare, so the words stand beside the picture there. */}
      <div className="flex h-full flex-col short:grid short:grid-cols-[19rem_1fr] short:grid-rows-[1fr_auto]">
        <div className={`relative z-10 shrink-0 rounded-b-[26px] px-5 pb-5 pt-[max(0.75rem,env(safe-area-inset-top))] transition-colors duration-200 motion-reduce:transition-none short:rounded-none short:pl-[max(1.25rem,env(safe-area-inset-left))] ${PANEL[say.mood]}`}>
          <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2">
            <button type="button" onClick={onClose} aria-label="Close the scanner" className="grid h-11 w-11 place-items-center rounded-full bg-ink/6 text-ink transition-colors hover:bg-ink/12">
              <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
                <path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <p id={titleId} className="truncate text-center text-[0.9375rem] font-medium text-ink">
              {passportOf(traveller)}
            </p>
            {corner}
          </div>
          {/* Room for two lines of each is always kept, so tips come and go without anything moving. */}
          <div aria-live="polite" className="mt-3 min-h-[7.5rem]">
            <p className="text-[1.75rem] font-bold leading-[1.12] tracking-[-0.02em] text-ink">{say.title}</p>
            <p className="mt-1.5 text-base leading-snug text-ink-soft">{say.more}</p>
          </div>
          <div aria-hidden="true" className={`absolute inset-x-5 bottom-3 h-1 overflow-hidden rounded-full bg-ink/10 transition-opacity duration-200 ${loading === null || say.mood !== "calm" ? "opacity-0" : ""}`}>
            <div className="h-full origin-left rounded-full bg-ink transition-transform duration-200" style={{ transform: `scaleX(${loading ?? 1})` }} />
          </div>
        </div>
        <div className="relative -mt-[26px] min-h-0 flex-1 overflow-hidden short:col-start-2 short:row-span-2 short:row-start-1 short:mt-0">{children}</div>
        <div className="grid shrink-0 gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 short:pl-[max(1.25rem,env(safe-area-inset-left))]">{foot}</div>
      </div>
    </dialog>
  );
}

export function Privacy({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center justify-center gap-2 text-center text-[0.8125rem] text-ivory-muted">
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <rect x="3" y="7" width="10" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
      {children}
    </p>
  );
}
