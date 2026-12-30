"use client";

import { useEffect, useRef, useState } from "react";
import { flightsExcluded } from "@/lib/flights";
import { useOrigin } from "@/components/origin/OriginContext";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import type { Photo } from "@/data/media";
import { originName } from "@/data/origins";
import { originsForTrip } from "@/data/queries";
import type { ItineraryDay, OriginCity, Trip } from "@/data/types";
import { withGsap } from "@/lib/gsap-later";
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
  const photoFor = (i: number) => (photos.length ? photos[i % photos.length] : null);
  const photo = photoFor(day);

  useEffect(() => {
    topRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [day]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    return withGsap(({ gsap, ScrollTrigger }) => {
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
    });
  }, [total]);

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] lg:gap-10">
        <ol ref={listRef} className="itinerary-line relative grid gap-5 pl-9">
          <span aria-hidden className="absolute bottom-8 left-[11px] top-7 w-px bg-paper-line" />
          <span aria-hidden className="itinerary-line__drawn absolute bottom-8 left-[10.5px] top-7 w-[2px] bg-crimson" />
          {trip.itinerary.map((d, i) => {
            const strip = photoFor(i);
            return (
              <li key={d.day} data-day className="itinerary-day relative">
                <span aria-hidden className="itinerary-day__dot absolute -left-9 top-[18px] grid h-[23px] w-[23px] place-items-center rounded-full border-2 border-crimson bg-paper-50">
                  <span className="h-2 w-2 rounded-full bg-crimson" />
                </span>
                <div className="relative flex flex-col gap-3 overflow-hidden rounded-3xl border border-paper-line bg-paper-0 transition-colors hover:border-ink/35">
                  {strip ? (
                    <div className="relative aspect-[5/2] bg-paper-100 lg:hidden">
                      <TripPhoto photo={strip} sizes="100vw" />
                    </div>
                  ) : null}
                  <div className="grid gap-3 p-5">
                    <p className="t-meta text-ink-muted">Day {d.day}</p>
                    <h3 className="font-[family-name:var(--font-display)] text-[1.375rem] font-bold leading-tight text-ink">{d.title}</h3>
                    <ul className="grid gap-3 text-[0.9375rem] leading-snug">
                      {d.rows.slice(0, PREVIEW).map((r) => (
                        <li key={r.time + r.title} className="grid grid-cols-[44px_minmax(0,1fr)] gap-2.5">
                          <span className="tnum font-semibold text-ink-muted">{r.time}</span>
                          <span className={r.kind === "experience" ? "font-bold text-ink" : "text-ink-soft"}>
                            {r.title}
                            {r.kind === "experience" ? (
                              <Icon name="star" size={11} filled className="ml-1 inline-block align-baseline text-crimson" />
                            ) : null}
                          </span>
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
                      className="mt-1 inline-flex cursor-pointer items-center gap-2 self-start pt-1 t-body-sm font-bold text-ink after:absolute after:inset-0 after:rounded-3xl"
                    >
                      {/* The dialog adds photos and details, so it is worth opening even when every stop already shows. */}
                      {d.rows.length > PREVIEW ? `See all ${d.rows.length} stops` : "See the day in full"} <Icon name="arrow" size={14} />
                      <span className="sr-only">for day {d.day}</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Wide screens: the photo for the day in the middle of the screen */}
        {photos.length ? (
          <div className="relative hidden lg:block">
            <div className="sticky top-28">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[24px] bg-paper-100">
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
                <p className="tnum absolute bottom-4 left-4 rounded-full bg-night-900/75 px-3.5 py-1.5 t-body-sm font-semibold text-ivory">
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
            <p className="t-meta text-ink-muted">
              Day {current.day} of {total}
            </p>
            <h2 id="day-dialog-title" className="t-heading-l text-ink">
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

/** Transit from the visitor's city and the meeting point, shown on day one. */
function GettingThere({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const origins = originsForTrip(trip);
  const active: OriginCity = origins.includes(origin) ? origin : origins[0];
  const legs = trip.transit?.[active] ?? [];

  return (
    <div className="grid gap-3 rounded-2xl border border-paper-line bg-paper-50 p-4 t-body-sm text-ink-soft">
      {trip.transit ? (
        <>
          {!origins.includes(origin) ? (
            <p>
              This trip doesn’t leave from {originName(origin)} yet. Showing {originName(active)}.
            </p>
          ) : null}
          {flightsExcluded(trip) ? (
            <p>
              <strong className="font-semibold text-ink">Flights aren’t included.</strong> This is the flight the group takes. You
              book it yourself, and we can help you find it.
            </p>
          ) : null}
          <ul className="grid gap-2">
            {legs.map((l) => (
              <li key={l.depart + l.from}>
                <span className="font-semibold text-ink">
                  {l.from} → {l.to}
                </span>
                <span className="block text-ink-muted">
                  {l.mode} · leaves {l.depart}, arrives {l.arrive}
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
      <p className="border-t border-paper-line pt-3">
        <span className="font-semibold text-ink">Assembly:</span> {trip.assembly}
      </p>
    </div>
  );
}

function Timeline({ day }: { day: ItineraryDay }) {
  return (
    <ol className="grid">
      {day.rows.map((r, i) => (
        <li key={r.time + r.title} className="grid grid-cols-[52px_16px_minmax(0,1fr)] gap-x-3">
          <span className="tnum pt-0.5 t-body-sm font-semibold text-ink-muted">{r.time}</span>
          <span aria-hidden className="flex flex-col items-center">
            <span
              className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full border ${
                r.kind === "experience" ? "border-crimson bg-crimson" : "border-ink/35 bg-paper-0"
              }`}
            />
            {i < day.rows.length - 1 ? <span className="mt-1 w-px flex-1 bg-paper-line" /> : null}
          </span>
          <span className="grid content-start gap-1 pb-5">
            <span className="font-bold text-ink">{r.title}</span>
            {r.line ? <span className="t-body-sm text-ink-muted">{r.line}</span> : null}
            {r.duration ? <span className="t-meta text-ink-muted">{r.duration}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
