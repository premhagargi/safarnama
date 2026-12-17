"use client";

import { useState } from "react";
import { ApiError, api } from "@/lib/client-api";
import type { PublicReview, TripReviewData } from "@/lib/reviews/public";
import { Stars } from "@/components/ui/Stars";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthOf = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

/** What guests said about this trip: the average, the spread, then the reviews. */
export function TripReviews({ tripSlug, data }: { tripSlug: string; data: TripReviewData }) {
  const [reviews, setReviews] = useState<PublicReview[]>(data.reviews);
  const [page, setPage] = useState(1);
  const [done, setDone] = useState(data.reviews.length >= data.count);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const more = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const next = await api<{ reviews: PublicReview[] }>(`/api/reviews?trip=${tripSlug}&page=${page + 1}`);
      const known = new Set(reviews.map((r) => r.id));
      const all = [...reviews, ...next.reviews.filter((r) => !known.has(r.id))];
      setReviews(all);
      setPage(page + 1);
      setDone(next.reviews.length === 0 || all.length >= data.count);
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : "We couldn't load more reviews.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-8">
      <div className="grid gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-12">
        <div className="grid justify-items-start gap-2">
          <p className="font-price text-[3.5rem] font-bold leading-none tracking-tight text-ink">{data.average.toFixed(1)}</p>
          <Stars rating={data.average} size={20} className="text-crimson" />
          <p className="t-body-sm text-ink-muted">
            {data.count} {data.count === 1 ? "review" : "reviews"}
          </p>
        </div>
        <dl className="grid max-w-sm gap-1.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = data.stars[star - 1];
            return (
              <div key={star} className="grid grid-cols-[3.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-[0.8125rem] text-ink-soft">
                <dt>
                  {star} {star === 1 ? "star" : "stars"}
                </dt>
                <dd aria-hidden className="h-2 overflow-hidden rounded-full bg-paper-100">
                  <span className="block h-full rounded-full bg-crimson" style={{ width: `${(n / data.count) * 100}%` }} />
                </dd>
                <dd className="tnum text-right">{n}</dd>
              </div>
            );
          })}
        </dl>
      </div>

      <ul className="grid gap-8">
        {reviews.map((r) => (
          <li key={r.id} className="grid gap-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="font-bold text-ink">{r.name}</p>
              <Stars rating={r.rating} size={15} className="text-crimson" />
              {r.travelled && <p className="t-body-sm text-ink-muted">Travelled in {monthOf(r.travelled)}</p>}
            </div>
            <p className="measure whitespace-pre-line break-words text-ink-soft">{r.body}</p>
            {r.reply && (
              <div className="measure mt-1 grid gap-1 rounded-2xl bg-paper-100 p-4">
                <p className="t-body-sm font-bold text-ink">One X Destiny replied</p>
                <p className="t-body-sm whitespace-pre-line break-words text-ink-soft">{r.reply}</p>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="grid justify-items-start gap-3">
        {!done && (
          <button type="button" onClick={more} disabled={busy} aria-busy={busy} className="btn btn-ghost-paper min-w-52 disabled:cursor-wait disabled:opacity-70">
            {busy ? "Loading" : failure ? "Try again" : "Show more reviews"}
          </button>
        )}
        {failure && (
          <p role="alert" className="t-body-sm text-crimson">
            {failure}
          </p>
        )}
        <p className="t-body-sm text-ink-muted">
          Every review is from a guest who booked this trip with us and travelled. We publish low ratings as well as high ones.
        </p>
      </div>
    </div>
  );
}
