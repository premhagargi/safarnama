"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readVisitChoice, saveVisitChoice, VISIT_CHOICE_EVENT } from "@/lib/visit-consent";

const SENT_KEY = "onex.visit";
const ARRIVAL_KEY = "onex.arrival";
/** Private links hold a secret in their address, so they are never reported. */
const PRIVATE = /^\/(admin|review|documents|itinerary|unsubscribe|support\/.+|booking|account|verify)(\/|$)/;

type Arrival = { path: string; search: string; referrer: string };

/** Sent once per browser tab, or again when they come back through a different campaign link. */
function send(a: Arrival) {
  const tagged = /[?&](utm_source|gclid|gbraid|wbraid|fbclid)=/.test(a.search);
  const mark = tagged ? a.search : "seen";
  try {
    const seen = sessionStorage.getItem(SENT_KEY);
    if (seen && (!tagged || seen === mark)) return;
    sessionStorage.setItem(SENT_KEY, mark);
  } catch {
    /* storage blocked: the server still drops repeats */
  }
  void fetch("/api/visits/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a), keepalive: true }).catch(() => undefined);
}

/**
 * Asks once whether we may remember what brought a visitor, and reports the
 * arrival only if they say yes.
 */
export function VisitTracker() {
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    const { pathname, search } = window.location;
    if (PRIVATE.test(pathname)) return;
    let arrival: Arrival = { path: pathname, search, referrer: document.referrer };
    try {
      // Kept until they answer, so a campaign link isn't lost if they click on first.
      const held = sessionStorage.getItem(ARRIVAL_KEY);
      if (held && !/[?&]utm_source=/.test(search)) arrival = JSON.parse(held) as Arrival;
      else sessionStorage.setItem(ARRIVAL_KEY, JSON.stringify(arrival));
    } catch {
      /* storage blocked: report this page */
    }

    const choice = readVisitChoice();
    if (choice === "yes") send(arrival);
    // Wait until they move down the page, so the question never covers what they came to see first.
    const onScroll = () => {
      if (window.scrollY < 160) return;
      window.removeEventListener("scroll", onScroll);
      setAsk(true);
    };
    if (choice === null) window.addEventListener("scroll", onScroll, { passive: true });
    const onChoice = () => {
      window.removeEventListener("scroll", onScroll);
      setAsk(false);
      if (readVisitChoice() === "yes") send(arrival);
    };
    window.addEventListener(VISIT_CHOICE_EVENT, onChoice);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener(VISIT_CHOICE_EVENT, onChoice);
    };
  }, []);

  if (!ask) return null;
  const button = "min-h-11 flex-1 cursor-pointer rounded-full border border-ink px-4 text-sm font-semibold";
  return (
    <aside
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-24 z-40 grid gap-3 rounded-3xl border border-paper-line bg-paper-0 p-4 text-ink shadow-lg sm:inset-x-auto sm:left-5 sm:max-w-sm lg:bottom-5"
    >
      <p className="text-sm leading-relaxed">
        May we save a cookie that remembers which link brought you here? It tells us which posts work.{" "}
        <Link href="/privacy/#how-you-found-us" className="underline underline-offset-2">
          Details
        </Link>
      </p>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => saveVisitChoice("yes")}>
          Allow
        </button>
        <button type="button" className={button} onClick={() => saveVisitChoice("no")}>
          No thanks
        </button>
      </div>
    </aside>
  );
}
