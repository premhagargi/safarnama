"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { gsap } from "@/lib/gsap";
import { ApiError, api, guestMessage, rememberReferral } from "@/lib/client-api";
import { toast } from "sonner";
import { DURATION, EASE, STAGGER } from "@/lib/motion";

interface Unlock {
  code: string;
  referredBy: string;
  unlockPayload: { type?: string; description?: string; message?: string; percent?: number } | null;
}

/** Only ever send people to our own trip and destination pages. */
const SAFE = /^(tours|vacations|destinations)\/[a-z0-9-]+$/i;

/**
 * Where a Scout's link lands (/r/CODE, or /r/CODE/tours/some-trip).
 *
 *  1. Records the click (once per browser session, so a refresh isn't a second click).
 *  2. Asks what the code unlocks, and who sent you.
 *  3. Remembers the code for 30 days, so if you save your details or book later,
 *     the right Scout is credited (plan §5A).
 *  4. Takes you where the link pointed, after a beat to read who invited you.
 */
export function ReferralLanding({ code, rest }: { code: string; rest: string[] }) {
  const [state, setState] = useState<"loading" | "valid" | "invalid" | "failed">("loading");
  const [info, setInfo] = useState<Unlock | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const dest = rest.join("/");
  const target = SAFE.test(dest) ? `/${dest}/` : "/destinations/";

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const seenKey = `onex.tracked.${code}`;
        let first = true;
        try {
          first = !sessionStorage.getItem(seenKey);
          sessionStorage.setItem(seenKey, "1");
        } catch {
          /* ignore */
        }
        const [track, unlock] = await Promise.all([
          first ? api<{ valid: boolean }>("/api/scouts/referrals/track", { body: { code } }) : Promise.resolve({ valid: true }),
          // Only "no such code" means the link is wrong; anything else is worth another try.
          api<Unlock>(`/api/scouts/${encodeURIComponent(code)}/unlock`).catch((e) => {
            if (e instanceof ApiError && e.status === 404) return null;
            throw e;
          }),
        ]);
        if (off) return;
        if (track.valid && unlock) {
          rememberReferral(code);
          setInfo(unlock);
          setState("valid");
          toast.success(`Invitation from ${unlock.referredBy}`, { description: "We'll remember who sent you for 30 days." });
        } else {
          setState("invalid");
        }
      } catch (e) {
        if (off) return;
        setFailure(guestMessage(e, "Check your connection and try again."));
        setState("failed");
      }
    })();
    return () => {
      off = true;
    };
  }, [code, attempt]);

  useEffect(() => {
    if (state !== "valid") return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo("[data-ref-in]", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: DURATION.scene, stagger: STAGGER.items, ease: EASE.emphasis });
    }
  }, [state]);

  const perk = info?.unlockPayload?.description || info?.unlockPayload?.message;

  return (
    <section className="surface-paper relative isolate grid min-h-[calc(100svh-76px)] place-items-center overflow-hidden px-5 py-20">
      <div className="grid w-full max-w-xl justify-items-start gap-6">
        {state === "loading" ? (
          <p className="t-meta text-ink-muted" role="status">Opening your invitation…</p>
        ) : state === "valid" && info ? (
          <>
            <p data-ref-in className="t-meta text-crimson">An invitation</p>
            <h1 data-ref-in className="t-display-l text-ink">
              {info.referredBy} thought <em className="font-normal italic text-crimson">of you.</em>
            </h1>
            <p data-ref-in className="text-[1.0625rem] leading-relaxed text-ink-soft">
              {info.referredBy} is a One X Destiny Scout, and sent you here because they think you would love where we go: curated journeys across India, taken slowly.
            </p>
            {perk ? (
              <p data-ref-in className="frame w-full rounded-3xl border border-paper-line bg-paper-0 p-5 text-[0.9375rem] text-ink">
                <span className="t-meta mb-2 block text-crimson">Unlocked for you</span>
                {perk}
              </p>
            ) : null}
            <div data-ref-in className="flex flex-col gap-3 sm:flex-row">
              <Link href={target} className="btn btn-crimson">{dest ? "Take me there" : "See the collection"}</Link>
              <Link href="/enquire/" className="btn btn-ghost-paper">Say hello</Link>
            </div>
            <p data-ref-in className="text-[0.8125rem] text-ink-muted">We&rsquo;ll remember who sent you for 30 days, so they&rsquo;re credited if you book.</p>
          </>
        ) : state === "failed" ? (
          <div role="alert" className="grid justify-items-start gap-6">
            <h1 className="t-display-l text-ink">We couldn&rsquo;t open your invitation.</h1>
            <p className="text-ink-soft">{failure}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setState("loading");
                  setAttempt((a) => a + 1);
                }}
                className="btn btn-crimson"
              >
                Try again
              </button>
              <Link href={target} className="btn btn-ghost-paper">Go to the site</Link>
            </div>
          </div>
        ) : (
          <>
            <h1 className="t-display-l text-ink">That link <em className="font-normal italic text-crimson">has wandered off.</em></h1>
            <p className="text-ink-soft">We don&rsquo;t recognise this Scout link, but everything else works. Come and look around.</p>
            <Link href="/destinations/" className="btn btn-crimson">See the collection</Link>
          </>
        )}
      </div>
    </section>
  );
}
