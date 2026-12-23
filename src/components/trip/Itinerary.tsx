"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useOrigin } from "@/components/origin/OriginContext";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { photosForHighlights, type Photo } from "@/data/media";
import { originName } from "@/data/origins";
import { originsForTrip } from "@/data/queries";
import type { ItineraryDay, OriginCity, Trip } from "@/data/types";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { clock12 } from "@/lib/trip-stage";
import { TripPhoto } from "./TripPhoto";

/** Stops previewed on a day card before "See all". */
const PREVIEW = 4;

/**
 * Day by day, read as a journey: the days run down a line that draws itself
 * as you scroll, and each day's dot fills when the line reaches it. On wide
 * screens the photo beside the list follows the day in the middle of the
 * screen; on phones each day carries its own photo. Each day still opens its
 * full timeline in a dialog. Reduced motion: everything shown, nothing moves.
 */
export function ItineraryDays({ trip, photos }: { trip: Trip; photos: Photo[] }) {
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const total = trip.itinerary.length;
  // `day` is kept while closing so the dialog's exit animation has content.
  const current = trip.itinerary[day];
  // Under a day on phones: only a photo of something that day holds, and never the same one twice.
  const shown = useMemo(() => {
    const used = new Set<string>();
    return trip.itinerary.map((d) => {
      const left = photos.filter((p) => !used.has(p.src));
      const hit = photosForHighlights([{ name: d.title, line: d.rows.filter((r) => r.kind === "experience").map((r) => `${r.title} ${r.line ?? ""}`).join(" ") }], left)?.[0] ?? null;
      if (hit) used.add(hit.src);
      return hit;
    });
  }, [trip.itinerary, photos]);
  // Beside the list there is always a picture of the place, the day's own when it has one.
  const photoFor = (i: number) => shown[i] ?? (photos.length ? photos[i % photos.length] : null);
  const photo = shown[day];

  useEffect(() => {
    topRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [day]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const mm = gsap.matchMedia(list);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const items = Array.from(list.querySelectorAll<HTMLElement>("[data-day]"));
      const line = ScrollTrigger.create({
        trigger: list,
        start: "top 62%",
        end: "bottom 62%",
        onUpdate: (self) => list.style.setProperty("--p", self.progress.toFixed(3)),
        onRefresh: (self) => list.style.setProperty("--p", self.progress.toFixed(3)),
      });
      const dots = items.map((item) =>
        ScrollTrigger.create({
          trigger: item,
          start: "top+=28 62%",
          onEnter: () => (item.dataset.on = "true"),
          onLeaveBack: () => (item.dataset.on = "false"),
          onRefresh: (self) => (item.dataset.on = String(self.progress > 0 || self.isActive)),
        })
      );
      return () => {
        line.kill();
        dots.forEach((d) => d.kill());
        list.style.removeProperty("--p");
        items.forEach((item) => delete item.dataset.on);
      };
    });
    mm.add("(min-width: 1024px)", () => {
      list.querySelectorAll<HTMLElement>("[data-day]").forEach((item, i) => {
        ScrollTrigger.create({
          trigger: item,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => self.isActive && setActive(i),
        });
      });
    });
    return () => mm.revert();
  }, [total]);

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] lg:gap-10">
        <ol ref={listRef} className="itinerary-line relative grid gap-6 pl-9">
          <span aria-hidden className="absolute bottom-8 left-[11px] top-7 w-px bg-paper-line" />
          <span aria-hidden className="itinerary-line__drawn absolute bottom-8 left-[10.5px] top-7 w-[2px] bg-crimson" />
          {trip.itinerary.map((d, i) => {
            const strip = shown[i];
            return (
              <li key={d.day} data-day className="itinerary-day relative pb-3">
                <span aria-hidden className="itinerary-day__dot absolute -left-9 top-[3px] grid h-[23px] w-[23px] place-items-center rounded-full border-2 border-crimson bg-paper-0">
                  <span className="h-2 w-2 rounded-full bg-crimson" />
                </span>
                <p className="text-base leading-7 text-ink-muted">Day {d.day}</p>
                <h3 className="text-xl font-bold leading-snug tracking-[-0.02em] text-ink lg:text-2xl">{d.title}</h3>
                {strip ? (
                  <div className="relative mt-3 aspect-[16/10] overflow-hidden rounded-[24px] bg-paper-100 lg:hidden">
                    <TripPhoto photo={strip} sizes="90vw" />
                  </div>
                ) : null}
                <ul className="mt-3 grid gap-2.5 text-base leading-snug">
                  {d.rows.slice(0, PREVIEW).map((r) => (
                    <li key={r.time + r.title} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
                      <span className="tnum text-ink-muted">{clock12(r.time)}</span>
                      <span className={r.kind === "experience" ? "font-semibold text-ink" : "text-ink-soft"}>{r.title}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setDay(i);
                    setOpen(true);
                  }}
                  aria-haspopup="dialog"
                  className="mt-1.5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-base font-semibold text-crimson underline-offset-4 hover:underline"
                >
                  {d.rows.length > PREVIEW ? `See all ${d.rows.length} stops` : "See the whole day"}
                  <span className="sr-only"> of day {d.day}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Wide screens: the photo for the day in the middle of the screen */}
        {photos.length ? (
          <div className="relative hidden lg:block">
            <div className="sticky top-28">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] bg-paper-100">
                {trip.itinerary.map((d, i) => {
                  const p = photoFor(i);
                  return p ? (
                    <div
                      key={d.day}
                      aria-hidden
                      className="absolute inset-0 transition-[opacity,transform] duration-slow ease-emphasis motion-reduce:transition-none"
                      style={{ opacity: active === i ? 1 : 0, transform: active === i ? "scale(1)" : "scale(1.06)" }}
                    >
                      <TripPhoto photo={p} sizes="380px" />
                    </div>
                  ) : null;
                })}
                <p className="tnum absolute bottom-4 left-4 rounded-full bg-paper-0 px-3.5 py-1.5 text-sm font-semibold text-ink">
                  Day {trip.itinerary[active]?.day ?? 1} of {total}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        size="reading"
        labelledBy="day-dialog-title"
        bodyClassName="p-0"
        mediaTop={Boolean(photo)}
        footer={
          total > 1 ? (
            <div className="flex items-center justify-between gap-3">
              {day > 0 ? (
                <button type="button" onClick={() => setDay(day - 1)} className="btn btn-ghost-paper">
                  <Icon name="arrowLeft" size={16} /> Day {trip.itinerary[day - 1].day}
                </button>
              ) : (
                <span />
              )}
              {day < total - 1 ? (
                <button type="button" onClick={() => setDay(day + 1)} className="btn btn-crimson">
                  Day {trip.itinerary[day + 1].day} <Icon name="arrow" size={16} />
                </button>
              ) : null}
            </div>
          ) : undefined
        }
      >
        <div ref={topRef}>
          <div className="sticky top-0 z-10 h-0">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-3 top-3 grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-night-900/75 text-ivory transition-colors hover:bg-night-900"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          {photo ? (
            <div className="relative h-56 bg-paper-100">
              <TripPhoto key={photo.src} photo={photo} sizes="(min-width: 640px) 576px, 100vw" />
            </div>
          ) : null}
          <div className={`grid gap-4 p-5 sm:p-7 ${photo ? "" : "pt-16"}`}>
            <p className="text-base text-ink-muted">
              Day {current.day} of {total}
            </p>
            <h2 id="day-dialog-title" className="-mt-3 text-[1.75rem] font-bold leading-tight tracking-[-0.03em] text-ink">
              {current.title}
            </h2>
            {day === 0 ? <GettingThere trip={trip} /> : null}
            <Timeline day={current} />
          </div>
        </div>
      </Modal>
    </>
  );
}

/** "Day 0 · 17:25" reads as "the day before at 5:25 pm"; "Day 1 · 12:30 · The fort" as "day 1 at 12:30 pm, The fort". */
function legTime(raw: string): string {
  const m = /^Day\s+(\d+)\s*·\s*(from\s+)?(\d{2}:\d{2})(?:\s*·\s*(.+))?$/.exec(raw);
  if (!m) return raw;
  const day = m[1] === "0" ? "the day before" : `day ${m[1]}`;
  return `${day} ${m[2] ? "from" : "at"} ${clock12(m[3])}${m[4] ? `, ${m[4]}` : ""}`;
}

/** Transit from the visitor's city and the meeting point, shown on day one. */
function GettingThere({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const origins = originsForTrip(trip);
  const active: OriginCity = origins.includes(origin) ? origin : origins[0];
  const legs = trip.transit?.[active] ?? [];

  return (
    <div className="grid gap-3 rounded-[20px] bg-honey-soft p-5 text-base leading-snug text-ink-soft">
      {trip.transit ? (
        <>
          {!origins.includes(origin) ? (
            <p>
              This trip doesn’t leave from {originName(origin)} yet. Showing {originName(active)}.
            </p>
          ) : null}
          <ul className="grid gap-2">
            {legs.map((l) => (
              <li key={l.depart + l.from}>
                <span className="font-semibold text-ink">
                  {l.from} to {l.to}
                </span>
                <span className="block">
                  {l.mode}. Leaves {legTime(l.depart)}, arrives {legTime(l.arrive)}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          <strong className="font-semibold text-ink">Make your own way.</strong> We share directions and options when you
          book.
        </p>
      )}
      <p className="border-t border-ink/10 pt-3">
        <span className="font-semibold text-ink">You meet the group:</span> {legTime(trip.assembly)}
      </p>
    </div>
  );
}

function Timeline({ day }: { day: ItineraryDay }) {
  return (
    <ol className="grid">
      {day.rows.map((r, i) => (
        <li key={r.time + r.title} className="grid grid-cols-[4.5rem_16px_minmax(0,1fr)] gap-x-3">
          <span className="tnum text-[0.9375rem] leading-6 text-ink-muted">{clock12(r.time)}</span>
          <span aria-hidden className="flex flex-col items-center">
            <span
              className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full border ${
                r.kind === "experience" ? "border-crimson bg-crimson" : "border-ink/35 bg-paper-0"
              }`}
            />
            {i < day.rows.length - 1 ? <span className="mt-1 w-px flex-1 bg-paper-line" /> : null}
          </span>
          <span className="grid content-start gap-1 pb-5">
            <span className="text-base font-semibold leading-6 text-ink">{r.title}</span>
            {r.line ? <span className="text-base leading-snug text-ink-muted">{r.line}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
