"use client";
/** The scanned page, to check the form against. It moves to whichever line the guest is on, so nobody has to squint. */
import { useState } from "react";
import { CODE_SPOT, type Spot, type Spots } from "@passport/core/spots";
import type { Field } from "@passport/core/types";
import { useUrl } from "./useUrl";

/** Shapes, as width over height: the page itself, and the window it's seen through. */
const PAGE = 125 / 88, WINDOW = 2.1;
/** The window's height as a share of the page's, both at full width. */
const TALL = PAGE / WINDOW;
const within = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

function place(spot: Spot | null) {
  if (!spot) return { s: TALL, x: (1 - TALL) / 2, y: 0 };
  const [left, top, w, h] = spot;
  const s = within(0.62 / w, 1.5, 2.8);
  return { s, x: within(0.5 - (left + w / 2) * s, 1 - s, 0), y: within(TALL / 2 - (top + h / 2) * s, TALL - s, 0) };
}

export function PagePhoto({ page, spots, field }: { page: Blob; spots: Spots; field: Field | null }) {
  const url = useUrl(page);
  const [whole, setWhole] = useState(false);
  const spot = field ? (spots[field] ?? CODE_SPOT) : null;
  const { s, x, y } = place(whole ? null : spot);
  return (
    <button
      type="button"
      onClick={() => setWhole((w) => !w)}
      aria-label={whole || !spot ? "Your passport page. Show the line you’re on" : "Your passport page, closer. Show all of it"}
      className="relative block w-full max-w-md cursor-zoom-in overflow-hidden rounded-2xl bg-night-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      style={{ aspectRatio: WINDOW }}
    >
      <span className="absolute left-0 top-0 block w-full origin-top-left transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ aspectRatio: PAGE, transform: `translate(${x * 100}%, ${y * 100}%) scale(${s})` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser, held only in this tab */}
        {url && <img src={url} alt="" className="h-full w-full object-fill" />}
        {spot && (
          <span
            aria-hidden="true"
            className="absolute rounded-[3px] outline-crimson transition-[left,top,width,height] duration-300 ease-out motion-reduce:transition-none"
            style={{ left: `${spot[0] * 100 - 0.8}%`, top: `${spot[1] * 100 - 1}%`, width: `${spot[2] * 100 + 1.6}%`, height: `${spot[3] * 100 + 2}%`, outlineWidth: `${2 / s}px`, outlineStyle: "solid" }}
          />
        )}
      </span>
    </button>
  );
}
