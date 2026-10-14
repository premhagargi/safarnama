"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ORIGINS, originName } from "@/data/origins";
import { useOrigin } from "./OriginContext";
import { Icon } from "@/components/ui/Icon";

/**
 * Origin chip ("Leaving from Bengaluru") that opens a small listbox popover.
 * Keyboard: Enter/Space opens, arrows move, Escape closes.
 */
export function OriginPicker({ tone = "night", compact = false }: { tone?: "night" | "paper"; compact?: boolean }) {
  const { origin, setOrigin } = useOrigin();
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

  return (
    <div className="relative" onKeyDown={onKey}>
      <button
        ref={btn}
        type="button"
        className={`chip ${night ? "text-ivory hover:border-champagne" : "chip--paper text-ink hover:border-ink"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="pin" size={15} className={night ? "text-champagne" : "text-brass"} />
        <span>
          {compact ? null : <span className={night ? "text-ivory-muted" : "text-ink-muted"}>Leaving from </span>}
          {originName(origin)}
        </span>
        <Icon name="chevron" size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <ul
          ref={list}
          id={id}
          role="listbox"
          aria-label="Where do you leave from?"
          className={`absolute right-0 z-50 mt-2 w-60 border p-1.5 shadow-[0_24px_64px_rgb(0_0_0/0.4)] ${
            night ? "border-night-line bg-night-800 text-ivory" : "border-paper-line bg-paper-0 text-ink"
          }`}
        >
          <li className={`t-meta px-3 pb-2 pt-2 ${night ? "text-ivory-muted" : "text-ink-muted"}`} role="presentation">
            Where do you leave from?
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
                className={`flex min-h-11 w-full items-center justify-between px-3 text-left text-[0.9375rem] ${
                  night ? "hover:bg-night-700 focus:bg-night-700" : "hover:bg-paper-100 focus:bg-paper-100"
                }`}
              >
                {o.name}
                {o.slug === origin ? <Icon name="check" size={16} className={night ? "text-champagne" : "text-brass"} /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
