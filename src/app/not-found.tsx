"use client";

import { useState } from "react";
import Link from "next/link";
import { DESTINATIONS } from "@/data/destinations";
import { Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { usePlanner } from "@/components/planner/PlannerContext";

export default function NotFound() {
  const [flipped, setFlipped] = useState(false);
  const [compassAngle, setCompassAngle] = useState(42);
  const [compassMessage, setCompassMessage] = useState("Needle spinning erratically...");
  const { open: openPlanner } = usePlanner();

  const spinCompass = () => {
    const nextAngle = compassAngle + 180 + Math.floor(Math.random() * 360);
    setCompassAngle(nextAngle);
    const messages = [
      "Still lost. Try the chai stall.",
      "Pointing vaguely toward Spiti.",
      "Wait, the needle is pointing at you.",
      "Recalibrating... nope, still off the map.",
      "Heading 0° N: Civilization detected.",
    ];
    setCompassMessage(messages[Math.floor(Math.random() * messages.length)]);
  };

  return (
    <main className="surface-night relative isolate min-h-[100svh] overflow-hidden bg-night-900 text-ivory">
      {/* Decorative cosmic starry grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(to_right,#e8e0d2_1px,transparent_1px),linear-gradient(to_bottom,#e8e0d2_1px,transparent_1px)] [background-size:64px_64px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-champagne/10 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 bottom-1/4 h-96 w-96 rounded-full bg-forest/20 blur-[140px]"
      />

      <div className="wrap relative z-10 py-16 sm:py-24">
        {/* Top Header */}
        <div className="flex flex-col gap-6">
          <Meridian lead end className="max-w-md">
            Destination 404 · 00.0000° N, 00.0000° E
          </Meridian>

          <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            {/* Left Column: Playful Story & Rescue Options */}
            <div className="grid gap-8">
              <div className="grid gap-4">
                <span className="font-[family-name:var(--font-mono)] text-[0.8125rem] uppercase tracking-[0.2em] text-champagne">
                  [ OFF THE TRAIL ]
                </span>
                <h1 className="t-display-hero !text-[clamp(2.75rem,5.5vw,5rem)] leading-[0.95]">
                  You wandered off <br />
                  <em className="font-extralight italic text-champagne">the map.</em>
                </h1>
                <p className="max-w-xl text-[1.0625rem] leading-relaxed text-ivory/85 sm:text-[1.15rem]">
                  Six places across India, taken slowly... and somehow you found the one spot that isn’t in our atlas.
                  Even our local Host has never set foot here. Did a camel in Jaisalmer give you bad directions?
                </p>
              </div>

              {/* Interactive Compass Widget */}
              <div className="flex flex-wrap items-center gap-4 border border-night-line bg-night-800/80 p-4 sm:p-5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={spinCompass}
                  className="group relative flex h-14 w-14 flex-none items-center justify-center rounded-full border border-champagne/40 bg-night-900 transition-transform active:scale-95"
                  title="Tap to spin compass"
                >
                  <svg
                    viewBox="0 0 100 100"
                    className="h-10 w-10 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                    style={{ transform: `rotate(${compassAngle}deg)` }}
                    aria-hidden
                  >
                    <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="2" className="text-night-line" />
                    <polygon points="50,14 56,50 50,44 44,50" fill="#c7a86b" />
                    <polygon points="50,86 56,50 50,56 44,50" fill="#5c564b" />
                    <circle cx="50" cy="50" r="3" fill="#e8e0d2" />
                  </svg>
                </button>
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-champagne">
                      Wanderer&rsquo;s Compass
                    </span>
                    <span className="text-[0.6875rem] text-ivory/50">· Tap needle</span>
                  </div>
                  <p className="truncate font-[family-name:var(--font-mono)] text-[0.875rem] text-ivory/90">
                    {compassMessage}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/" className="btn btn-primary-night flex items-center gap-2">
                  <span>Take me home</span>
                  <Icon name="arrow" size={16} />
                </Link>
                <Link href="/tours/" className="btn btn-ghost-night">
                  Browse real tours
                </Link>
                <button
                  type="button"
                  onClick={() => openPlanner("I am lost on Destination 404. Find me a real trip!")}
                  className="planner-pill !h-12 !px-5"
                >
                  <span aria-hidden className="text-[0.85em]">✦</span>
                  Ask AI Planner to rescue me
                </button>
              </div>
            </div>

            {/* Right Column: Flippable Keepsake Card (Destination 404) */}
            <div className="flex justify-center lg:justify-end">
              <div className="w-full max-w-[340px] [perspective:1200px]">
                <button
                  type="button"
                  onClick={() => setFlipped(!flipped)}
                  className="group relative aspect-[63/88] w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne"
                  aria-label={flipped ? "Show front of Destination 404 card" : "Show back of Destination 404 card"}
                >
                  <div
                    className="relative h-full w-full rounded-sm transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] [transform-style:preserve-3d]"
                    style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
                  >
                    {/* Front Face: The Lost Keepsake Card */}
                    <div className="absolute inset-0 overflow-hidden border border-champagne/30 bg-gradient-to-b from-[#141824] via-[#0d1017] to-[#07080c] p-[7cqw] text-ivory shadow-2xl [backface-visibility:hidden] [container-type:inline-size]">
                      {/* Top Bar */}
                      <div className="flex items-start justify-between">
                        <span className="font-[family-name:var(--font-mono)] text-[3.6cqw] uppercase tracking-[0.18em] text-ivory/85">
                          ONE-X-DESTINY
                        </span>
                        <div className="text-right">
                          <span className="font-[family-name:var(--font-mono)] text-[3.6cqw] uppercase tracking-[0.14em] text-champagne">
                            Destination
                          </span>
                          <span className="block font-[family-name:var(--font-display)] text-[10cqw] font-light leading-none text-champagne">
                            404
                          </span>
                        </div>
                      </div>

                      {/* Card Illustration Graphic */}
                      <div className="relative my-[8cqw] grid aspect-square place-items-center border border-dashed border-night-line bg-night-900/60 p-4">
                        <div className="grid justify-items-center gap-2 text-center">
                          <span className="font-[family-name:var(--font-display)] text-[16cqw] font-extralight text-champagne/80">
                            ?
                          </span>
                          <span className="font-[family-name:var(--font-mono)] text-[3cqw] uppercase tracking-[0.2em] text-ivory/50">
                            Uncharted Territory
                          </span>
                        </div>
                        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(7,8,12,0.85)_100%)]" />
                      </div>

                      {/* Bottom Details */}
                      <div className="grid gap-[2cqw]">
                        <span className="font-[family-name:var(--font-display)] text-[11cqw] font-extralight uppercase leading-none tracking-[0.04em]">
                          Nowhere
                        </span>
                        <span className="font-[family-name:var(--font-display)] text-[5.2cqw] italic text-ivory/80">
                          The Unmapped Frontier
                        </span>
                        <div className="mt-[1.5cqw] flex items-center gap-[2cqw] text-champagne">
                          <span className="h-px flex-1 bg-champagne/60" />
                          <span className="font-[family-name:var(--font-mono)] text-[3cqw] tracking-[0.08em]">
                            40.4040° N · 04.0404° E
                          </span>
                          <span className="h-px w-[5cqw] bg-champagne/60" />
                        </div>
                        <span className="mt-1 text-center font-[family-name:var(--font-mono)] text-[2.8cqw] tracking-[0.15em] text-champagne/80">
                          ✦ Tap card to read Host notes
                        </span>
                      </div>
                    </div>

                    {/* Back Face: Host Dispatch */}
                    <div
                      className="absolute inset-0 overflow-hidden border border-paper-line bg-paper-50 p-[7cqw] text-ink shadow-2xl [backface-visibility:hidden] [container-type:inline-size]"
                      style={{ transform: "rotateY(180deg)" }}
                    >
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#16140f_1px,transparent_1px)] [background-size:12px_12px]"
                      />
                      <div className="relative z-10 flex h-full flex-col justify-between">
                        <div className="flex items-start justify-between border-b border-ink/15 pb-2">
                          <span className="font-[family-name:var(--font-mono)] text-[3.2cqw] uppercase tracking-[0.16em]">
                            Host Dispatch · Field Notes
                          </span>
                          <span className="font-[family-name:var(--font-mono)] text-[3.2cqw] text-brass">
                            #404 / 0000
                          </span>
                        </div>

                        <div className="grid gap-[3cqw]">
                          <div>
                            <span className="font-[family-name:var(--font-mono)] text-[2.8cqw] uppercase tracking-[0.12em] text-ink-muted">
                              Assigned Traveler
                            </span>
                            <p className="font-[family-name:var(--font-display)] text-[7cqw] font-light leading-tight">
                              Lost Explorer
                            </p>
                          </div>

                          <div className="grid gap-[2cqw] border-t border-b border-ink/10 py-[3cqw] text-[3.2cqw] font-[family-name:var(--font-mono)]">
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Nearest Chai:</span>
                              <span className="font-semibold">42 km</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Signal:</span>
                              <span className="text-burgundy font-semibold">0 Bars</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Local Camels:</span>
                              <span className="font-semibold">Uncooperative</span>
                            </div>
                          </div>

                          <div className="rounded bg-paper-100 p-[3.2cqw] text-[3.2cqw] italic text-ink-muted leading-relaxed">
                            &ldquo;We told the team to map everything. They stopped at the dunes. Turn back before dusk.&rdquo;
                          </div>
                        </div>

                        <span className="text-center font-[family-name:var(--font-mono)] text-[2.8cqw] uppercase tracking-[0.12em] text-brass">
                          ✦ Tap card to flip back
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Rescue Teleporters: The 6 Real Destinations */}
        <div className="mt-20 border-t border-night-line pt-12 sm:mt-28">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="t-meta text-champagne">Emergency Escape Routes</p>
              <h2 className="t-display-m mt-1">Teleport back to civilization</h2>
            </div>
            <p className="text-[0.875rem] text-ivory-muted">
              Choose an authentic destination where our Hosts actually exist:
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DESTINATIONS.map((d) => (
              <Link
                key={d.slug}
                href={`/destinations/${d.slug}/`}
                className="group flex items-center justify-between border border-night-line bg-night-800/50 p-5 transition-all duration-300 hover:border-champagne/60 hover:bg-night-800 hover:translate-y-[-2px]"
              >
                <div className="grid gap-1">
                  <span className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.14em] text-champagne">
                    Destination {d.number}
                  </span>
                  <p className="font-[family-name:var(--font-display)] text-[1.4rem] font-light leading-none text-ivory transition-colors group-hover:text-champagne">
                    {d.city}
                  </p>
                  <span className="text-[0.8125rem] text-ivory-muted">{d.region}</span>
                </div>
                <span className="grid h-10 w-10 flex-none place-items-center rounded-full border border-night-line text-ivory transition-colors group-hover:border-champagne group-hover:bg-champagne group-hover:text-night-900">
                  <Icon name="arrow" size={16} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}