"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ORIGINS, originName } from "@/data/origins";
import { useOrigin } from "./OriginContext";
import { Icon } from "@/components/ui/Icon";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";

/**
 * Origin chip ("Leaving from Bengaluru") that opens a clean listbox popover
 * with 1-tap geolocation auto-detection and hub selection.
 */
export function OriginPicker({
  tone = "night",
  compact = false,
  look = "chip",
  align = "right",
  drop = "down",
  shown,
}: {
  tone?: "night" | "paper";
  compact?: boolean;
  /** "plain" reads as part of the page, "From Mumbai", with no outline. */
  look?: "chip" | "plain" | "value";
  align?: "left" | "right";
  /** With look "value": the city to show when a trip doesn't leave from theirs. */
  shown?: string;
  /** Opens upwards where the picker sits near the bottom of the screen. */
  drop?: "down" | "up";
}) {
  const { origin, setOrigin, detectOrigin, detecting } = useOrigin();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    const first = list.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    first?.focus();
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      btn.current?.focus();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const items = [...(list.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = e.key === "ArrowDown" ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
      items[next]?.focus();
    }
  }

  const night = tone === "night";
  const plain = look === "plain";
  const value = look === "value";

  return (
    <div className="relative" onKeyDown={onKey}>
      <button
        ref={btn}
        type="button"
        className={value ? "-mx-2 inline-flex min-h-8 max-w-full cursor-pointer items-center gap-1 rounded-full px-2 text-ink underline-offset-4 hover:underline" : plain ? `-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-base transition-colors ${night ? "text-ivory hover:bg-ivory/15" : "text-ink hover:bg-paper-0/50"}` : `chip cursor-pointer ${night ? "text-ivory hover:border-champagne" : "chip--paper text-ink hover:border-ink"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {value ? null : plain ? <HouseIcon name="pin" size={18} /> : <Icon name="pin" size={15} className={night ? "text-champagne" : "text-crimson"} />}
        <span>
          {value ? <span className="sr-only">From </span> : plain ? "From " : compact ? null : <span className={night ? "text-ivory-muted" : "text-ink-muted"}>Leaving from </span>}
          <span className={plain ? "font-bold" : value ? "font-[inherit]" : undefined}>{shown ?? originName(origin)}</span>
        </span>
        {plain || value ? (
          <HouseIcon name="chevronDown" size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        ) : (
          <Icon name="chevron" size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        )}
      </button>
      {open ? (
        <ul
          ref={list}
          id={id}
          role="listbox"
          aria-label="Where do you leave from?"
          className={`absolute z-50 w-64 ${drop === "up" ? "bottom-full mb-2" : "mt-2"} rounded-3xl border border-paper-line bg-paper-0 p-2 text-ink shadow-xl ${align === "left" ? "left-0" : "right-0"}`}
        >
          <li className="px-3.5 pb-1.5 pt-2 text-sm text-ink-muted" role="presentation">
            Where do you leave from?
          </li>
          <li role="presentation" className="mb-1 border-b border-paper-line pb-1">
            <button
              type="button"
              disabled={detecting}
              onClick={async () => {
                const detected = await detectOrigin();
                if (detected) setOpen(false);
              }}
              className="flex min-h-10 w-full items-center gap-2 rounded-full px-3.5 text-left text-[0.875rem] font-semibold text-crimson hover:bg-paper-100 cursor-pointer disabled:opacity-60"
            >
              <Icon name="pin" size={14} className="text-crimson shrink-0" />
              <span>{detecting ? "Detecting location…" : "Auto-detect my city"}</span>
            </button>
          </li>
          {ORIGINS.map((o) => (
            <li key={o.slug} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={o.slug === origin}
                onClick={() => {
                  setOrigin(o.slug);
                  setOpen(false);
                  btn.current?.focus();
                }}
                className="flex min-h-10 w-full items-center justify-between rounded-full px-3.5 text-left text-[0.9375rem] hover:bg-paper-100 focus:bg-paper-100 cursor-pointer"
              >
                {o.name}
                {o.slug === origin ? <Icon name="check" size={16} className="text-crimson" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
