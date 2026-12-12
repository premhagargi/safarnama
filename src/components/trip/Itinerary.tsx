"use client";

import { useEffect, useRef, useState } from "react";
import { useOrigin } from "@/components/origin/OriginContext";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import type { Photo } from "@/data/media";
import { originName } from "@/data/origins";
import { originsForTrip } from "@/data/queries";
import type { ItineraryDay, OriginCity, Trip } from "@/data/types";
import { TripPhoto } from "./TripPhoto";

/** Stops previewed on a day card before "See all". */
const PREVIEW = 4;

/** Day-by-day cards; each opens that day's full timeline in a dialog. */
export function ItineraryDays({ trip, photos }: { trip: Trip; photos: Photo[] }) {
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const total = trip.itinerary.length;
  // `day` is kept while closing so the dialog's exit animation has content.
  const current = trip.itinerary[day];
  const photo = photos.length ? photos[day % photos.length] : null;

  useEffect(() => {
    topRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [day]);

  return (
    <>
      <ol className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:px-0 lg:grid-cols-3">
        {trip.itinerary.map((d, i) => (
          <li
            key={d.day}
            className="relative flex w-[80%] flex-none snap-start flex-col gap-3 rounded-3xl border border-paper-line bg-paper-0 p-5 transition-colors hover:border-ink/35 sm:w-auto"
          >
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
              className="mt-auto inline-flex cursor-pointer items-center gap-2 self-start pt-2 t-body-sm font-bold text-ink after:absolute after:inset-0 after:rounded-3xl"
            >
              See all {d.rows.length} stops <Icon name="arrow" size={14} />
              <span className="sr-only">for day {d.day}</span>
            </button>
          </li>
        ))}
      </ol>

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
