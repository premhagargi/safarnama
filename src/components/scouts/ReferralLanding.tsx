"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { gsap } from "@/lib/gsap";
import { api, rememberReferral } from "@/lib/client-api";
import { toast } from "sonner";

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
  const [state, setState] = useState<"loading" | "valid" | "invalid">("loading");
  const [info, setInfo] = useState<Unlock | null>(null);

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
          api<Unlock>(`/api/scouts/${encodeURIComponent(code)}/unlock`).catch(() => null),
        ]);
        if (off) return;
        if (track.valid && unlock) {
          rememberReferral(code);
          setInfo(unlock);
          setState("valid");
          toast.success("Scout Invitation Activated", { description: `Referred by ${unlock.referredBy}. Benefits unlocked.` });
        } else {
          setState("invalid");
          toast.error("Invalid Invitation", { description: "This referral link is unrecognized or expired." });
        }
      } catch {
        if (!off) {
          setState("invalid");
          toast.error("Invitation Error", { description: "Could not verify referral code." });
        }
      }
    })();
    return () => {
      off = true;
    };
  }, [code]);

  useEffect(() => {
    if (state !== "valid") return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo("[data-ref-in]", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.12, ease: "expo.out" });
    }
  }, [state]);

  const perk = info?.unlockPayload?.description || info?.unlockPayload?.message;

  return (
    <section className="surface-night relative isolate grid min-h-[calc(100svh-76px)] place-items-center overflow-hidden px-5 py-20">
      <div aria-hidden className="atmosphere absolute inset-0 -z-10" style={{ ["--a" as string]: "#3e5a6e", ["--g" as string]: "#0b0a08" }} />
      <div className="grid w-full max-w-xl justify-items-start gap-6">
        {state === "loading" ? (
          <p className="t-meta text-ivory-muted" role="status">Opening your invitation…</p>
        ) : state === "valid" && info ? (
          <>
            <p data-ref-in className="t-meta text-champagne">An invitation</p>
            <h1 data-ref-in className="t-display-l">
              {info.referredBy} thought <em className="font-normal italic text-champagne">of you.</em>
            </h1>
            <p data-ref-in className="text-[1.0625rem] leading-relaxed text-ivory/85">
              {info.referredBy} is a ONE-X Scout, and sent you here because they think you would love where we go: six places across India, taken slowly.
            </p>
            {perk ? (
              <p data-ref-in className="frame w-full border border-night-line bg-night-800/70 p-5 text-[0.9375rem]">
                <span className="t-meta mb-2 block text-champagne">Unlocked for you</span>
                {perk}
              </p>
            ) : null}
            <div data-ref-in className="flex flex-col gap-3 sm:flex-row">
              <Link href={target} className="btn btn-primary-night">{dest ? "Take me there" : "See the collection"}</Link>
              <Link href="/enquire/" className="btn btn-ghost-night">Say hello</Link>
            </div>
            <p data-ref-in className="text-[0.8125rem] text-ivory-muted">We&rsquo;ll remember who sent you for 30 days, so they&rsquo;re credited if you book.</p>
          </>
        ) : (
          <>
            <h1 className="t-display-l">That link <em className="font-normal italic text-champagne">has wandered off.</em></h1>
            <p className="text-ivory/85">We don&rsquo;t recognise this Scout link, but everything else works. Come and look around.</p>
            <Link href="/destinations/" className="btn btn-primary-night">See the collection</Link>
          </>
        )}
      </div>
    </section>
  );
}
