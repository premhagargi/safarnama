"use client";

/**
 * PlannerPane — a right-side drawer that lets visitors chat with the ONEX
 * AI trip planner.
 *
 * Layout:
 *   left column (380px) — chat: context chips, message list, typing indicator, input bar (no top border)
 *   right area  (flex)  — Google Map; hides below lg
 *
 * Detail panel:
 *   When a destination/trip is clicked (from header pills or chat), its details open
 *   ONLY on the right map section (sitting on top of and hiding the map), with an "X"
 *   button in the corner to close it and return to the map. The chat column is NEVER covered.
 *   On mobile screens (< lg), the detail panel overlays the mobile view with the close "X".
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePlanner } from "./PlannerContext";
import type { PlanCard, PlanResponse } from "@/app/api/plan/route";
import { DESTINATIONS } from "@/data/destinations";
import { BrandIcon } from "@/components/brand/Logo";
import { WidgetErrorBoundary } from "@/components/ui/WidgetErrorBoundary";
import { ApiError, fetchJsonWithTimeout } from "@/lib/client-api";
import { toast } from "sonner";

// Google Maps component
const PlannerMap = dynamic(() => import("./PlannerMap"), { ssr: false });

// ── Types ─────────────────────────────────────────────────────────────────────
interface TripContext {
  where?: string;
  when?: string;
  who?: string;
  budget?: string;
}

type Message =
  | { role: "user"; text: string }
  | { role: "ai"; text: string; cards?: PlanCard[] };

const FEELINGS = [
  {
    emoji: "🏔️",
    label: "Awe & High Solitude",
    prompt: "I want vast, silent mountain horizons, high passes, and complete disconnect from city noise.",
  },
  {
    emoji: "🌿",
    label: "Slow & Grounded",
    prompt: "I'm looking for an unhurried, slow-paced retreat close to living forests and local traditions.",
  },
  {
    emoji: "🏜️",
    label: "Desert Wonder & Stillness",
    prompt: "I want starlit desert dunes, ancient fortress history, and peaceful fireside evenings.",
  },
  {
    emoji: "🕯️",
    label: "Sacred & Timeless",
    prompt: "I'm drawn to ancient ritual, historic river ghats, and deep spiritual immersion.",
  },
  {
    emoji: "🧭",
    label: "Rugged Off-Grid Frontier",
    prompt: "I want an adventurous, dramatic expedition across raw landscapes and hidden valleys.",
  },
];

const SUGGESTIONS = [
  "Show me something peaceful in the mountains",
  "I want a desert trip in winter",
  "Which trips suit a solo traveller?",
  "What's good for photography?",
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function ContextChip({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);

  if (editing) {
    return (
      <input
        ref={ref}
        className="h-7 min-w-0 flex-1 rounded-full border border-ink/20 bg-paper-50 px-3 text-[0.75rem] text-ink outline-none focus:border-ink/50"
        placeholder={placeholder}
        defaultValue={value}
        onBlur={(e) => {
          onChange(e.target.value);
          setEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onChange((e.target as HTMLInputElement).value);
            setEditing(false);
          }
        }}
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="flex h-7 items-center gap-1 rounded-full border border-ink/15 bg-white px-2.5 text-[0.73rem] font-medium text-ink/80 transition-colors hover:border-ink/30 hover:text-ink"
    >
      <span className="text-ink/45">{label}</span>
      <span className={value ? "text-ink" : "text-ink/40"}>{value || placeholder}</span>
    </button>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1.5 px-3 py-2">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block h-1.5 w-1.5 rounded-full bg-ink/40"
          style={{ animation: `dot-bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
        />
      ))}
    </div>
  );
}

// ── Detail panel ──────────────────────────────────────────────────────────────
type DetailTab = "overview" | "location";

function DetailPanel({
  card,
  onClose,
  onNavigate,
  saved,
  onSave,
  onAddToTrip,
}: {
  card: PlanCard;
  onClose: () => void;
  onNavigate: () => void;
  saved: boolean;
  onSave: () => void;
  onAddToTrip: () => void;
}) {
  const [tab, setTab] = useState<DetailTab>("overview");

  return (
    <div className="relative flex h-full w-full flex-col bg-white">
      {/* Header bar with Back button and corner 'X' close button */}
      <div className="flex h-12 flex-none items-center justify-between border-b border-paper-line bg-white px-4">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink/70 transition-colors hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back to map
        </button>

        {/* Corner 'X' close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="grid h-8 w-8 place-items-center rounded-full text-ink/60 transition-colors hover:bg-paper-100 hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Scrollable detail body */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {/* Photo with title & corner floating X button */}
        <div className="relative h-56 flex-none overflow-hidden sm:h-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.imageUrl}
            alt={card.title}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <p className="font-[family-name:var(--font-display)] text-[1.4rem] font-light leading-tight text-white sm:text-[1.6rem]">
              {card.title}
            </p>
            <p className="mt-0.5 text-[0.8125rem] text-white/80">{card.subtitle}</p>
          </div>
        </div>

        {/* Actions bar */}
        <div className="flex flex-none gap-2.5 border-b border-paper-line px-4 py-3">
          <button
            type="button"
            onClick={onSave}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full border py-2 text-[0.8125rem] font-medium transition-colors ${
              saved
                ? "border-terracotta bg-terracotta/5 text-terracotta"
                : "border-ink/20 text-ink hover:border-ink/40"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill={saved ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            {saved ? "Saved" : "Save"}
          </button>
          <button
            type="button"
            onClick={onAddToTrip}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-3 py-2 text-[0.8125rem] font-medium text-ivory transition-colors hover:bg-ink/85"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
            Add to trip
          </button>
          <Link
            href={card.href}
            onClick={onNavigate}
            className="flex flex-1 items-center justify-center gap-2 rounded-full border border-ink/20 px-3 py-2 text-[0.8125rem] font-medium text-ink transition-colors hover:border-ink/40"
          >
            View trip
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex flex-none border-b border-paper-line">
          {(["overview", "location"] as DetailTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 py-2.5 text-[0.8125rem] font-medium capitalize transition-colors ${
                tab === t
                  ? "border-b-2 border-ink text-ink font-semibold"
                  : "text-ink/50 hover:text-ink/80"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-5">
          {tab === "overview" && (
            <div className="grid gap-4">
              <p className="text-[0.9375rem] leading-relaxed text-ink/80">{card.desc}</p>
              {card.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {card.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-paper-50 px-2.5 py-0.5 text-[0.75rem] font-medium text-ink/65 border border-paper-line"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              {(card.price || card.days) && (
                <dl className="grid grid-cols-2 gap-4 border-t border-paper-line pt-4">
                  {card.days && (
                    <div>
                      <dt className="t-meta text-ink/50">Duration</dt>
                      <dd className="font-semibold text-ink">{card.days} days</dd>
                    </div>
                  )}
                  {card.price && (
                    <div>
                      <dt className="t-meta text-ink/50">From</dt>
                      <dd className="font-semibold text-brass">{card.price}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          )}
          {tab === "location" && (
            <div className="h-72 overflow-hidden rounded-3xl border border-paper-line">
              <PlannerMap
                cards={[card]}
                center={[card.lat, card.lng]}
                zoom={9}
                compact
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Planner Component ───────────────────────────────────────────────────
export function PlannerPane() {
  const { isOpen, close, prefill, destHint } = usePlanner();

  const [ctx, setCtx] = useState<TripContext>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState<PlanCard[]>([]);
  const [allCards, setAllCards] = useState<PlanCard[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<PlanCard | null>(null);
  const messagesEnd = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Refresh map viewport when detail overlay is closed
  useEffect(() => {
    if (!detail) {
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event("resize"));
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [detail]);

  // Prefill text + destination hint from the page that opened the planner
  useEffect(() => {
    if (!isOpen) return;
    if (prefill) {
      setInput(prefill);
      inputRef.current?.focus();
    }
    if (destHint) {
      const dest = DESTINATIONS.find((d) => d.slug === destHint);
      const cityName = dest?.city ?? destHint.charAt(0).toUpperCase() + destHint.slice(1);
      setCtx((c) => ({ ...c, where: cityName }));
    }
  }, [prefill, destHint, isOpen]);

  // Trap focus, ESC to close; clear open card detail when drawer closes
  useEffect(() => {
    if (!isOpen) {
      setDetail(null);
      return;
    }
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  const send = useCallback(
    async (text?: string) => {
      const msg = (text ?? input).trim();
      if (!msg || loading) return;
      setInput("");
      setMessages((m) => [...m, { role: "user", text: msg }]);
      setLoading(true);

      try {
        const data = await fetchJsonWithTimeout<PlanResponse>("/api/plan/", {
          method: "POST",
          body: { message: msg, context: ctx },
          timeoutMs: 20000,
        });
        setMessages((m) => [...m, { role: "ai", text: data.message, cards: data.cards }]);
        setAllCards((prev) => {
          const slugs = new Set(prev.map((c) => c.slug));
          const newItems = data.cards.filter((c) => !slugs.has(c.slug));
          return [...prev, ...newItems];
        });
        if (data.cards && data.cards.length > 0) {
          setSelectedSlug(data.cards[0].slug);
        }
      } catch (err) {
        const errMsg =
          err instanceof ApiError
            ? err.message
            : "Something went wrong. Please try again.";
        setMessages((m) => [
          ...m,
          { role: "ai", text: errMsg },
        ]);
        toast.error("Planner Unavailable", { description: errMsg });
      } finally {
        setLoading(false);
      }
    },
    [input, loading, ctx]
  );

  const toggleSave = useCallback((card: PlanCard) => {
    setSaved((prev) => {
      const exists = prev.some((c) => c.slug === card.slug);
      if (exists) {
        toast.info("Removed from Wishlist", { description: card.title });
        return prev.filter((c) => c.slug !== card.slug);
      } else {
        toast.success("Saved to Wishlist", { description: card.title });
        return [...prev, card];
      }
    });
  }, []);

  const isSaved = (card: PlanCard) => saved.some((c) => c.slug === card.slug);

  return (
    <div
      className={`planner-drawer ${isOpen ? "open" : ""}`}
      role="dialog"
      aria-label="Trip planner"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div className="planner-backdrop" onClick={close} aria-hidden />

      {/* Drawer Panel */}
      <div ref={panelRef} className="planner-panel flex flex-col bg-white">
        {/* Header Bar */}
        <div className="flex flex-none border-b border-paper-line bg-white">
          <div className="flex min-h-14 w-full flex-wrap items-center justify-between gap-3 px-5 py-2">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <BrandIcon tone="paper" size={22} className="shrink-0" />
                <span className="font-[family-name:var(--font-display)] text-[1.125rem] font-light tracking-wide text-ink whitespace-nowrap">
                  ONE X AI
                </span>
              </div>
              <div className="hidden h-4 w-[1px] bg-ink/15 sm:block" />
              {/* Context chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <ContextChip
                  label="Where"
                  value={ctx.where ?? ""}
                  placeholder="Anywhere"
                  onChange={(v) => setCtx((c) => ({ ...c, where: v }))}
                />
                <ContextChip
                  label="When"
                  value={ctx.when ?? ""}
                  placeholder="Any time"
                  onChange={(v) => setCtx((c) => ({ ...c, when: v }))}
                />
                <ContextChip
                  label="Who"
                  value={ctx.who ?? ""}
                  placeholder="Solo / couple / group"
                  onChange={(v) => setCtx((c) => ({ ...c, who: v }))}
                />
                <ContextChip
                  label="Budget"
                  value={ctx.budget ?? ""}
                  placeholder="Budget"
                  onChange={(v) => setCtx((c) => ({ ...c, budget: v }))}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              {saved.length > 0 && (
                <Link
                  href="/enquire/"
                  className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[0.75rem] font-medium text-ivory transition-colors hover:bg-ink/85"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                  </svg>
                  Create trip ({saved.length})
                </Link>
              )}
              <button
                type="button"
                onClick={close}
                aria-label="Close trip planner"
                className="grid h-9 w-9 place-items-center rounded-full text-ink/60 transition-colors hover:bg-paper-100 hover:text-ink"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Body: chat on left + map & details on right */}
        <div className="relative flex flex-1 overflow-hidden">
          {/* ── Left Column: Chat Interface ─────────────────────── */}
          <div className="flex w-full flex-col border-r border-paper-line bg-white lg:w-[380px] lg:flex-none">
            {/* Message list */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col justify-start gap-5 px-5 py-8">
                  <div className="flex flex-col items-center text-center">
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-paper-line bg-paper-50 p-2 shadow-2xs">
                      <BrandIcon tone="paper" size={26} />
                    </div>
                    <p className="font-[family-name:var(--font-display)] text-[1.35rem] font-light text-ink">
                      How would you like to feel?
                    </p>
                    <p className="mt-1 text-[0.8125rem] text-ink/55">
                      Explore by desired mood, or ask for specific routes.
                    </p>
                  </div>

                  {/* Black Tomato Feelings Engine Pills */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-ink-muted">
                      Curated Emotional Pacing
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {FEELINGS.map((f) => (
                        <button
                          key={f.label}
                          type="button"
                          onClick={() => send(f.prompt)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-50 px-3 py-1.5 text-[0.75rem] font-medium text-ink/80 transition-all hover:border-brass hover:bg-white hover:text-ink hover:shadow-2xs cursor-pointer text-left"
                        >
                          <span>{f.emoji}</span>
                          <span>{f.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Classic Prompts */}
                  <div className="grid w-full gap-1.5 pt-1">
                    <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-ink-muted">
                      Or Ask About
                    </span>
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => send(s)}
                        className="rounded-2xl border border-paper-line/80 bg-paper-50/70 px-4 py-2.5 text-left text-[0.78125rem] text-ink/70 transition-colors hover:border-ink/20 hover:bg-white hover:text-ink cursor-pointer"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 px-4 pb-4 pt-4">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`flex w-full ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {m.role === "user" ? (
                        <div className="planner-msg-user">
                          {m.text}
                        </div>
                      ) : (
                        <div className="flex w-full flex-col items-start gap-1.5">
                          <div className="flex items-center gap-1.5 pl-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-muted">
                            <BrandIcon tone="paper" size={13} />
                            <span>ONE X AI</span>
                          </div>
                          <div className="planner-msg-ai">
                            {m.text}
                          </div>
                          {m.cards && m.cards.length > 0 && (
                            <div className="flex w-full flex-col gap-2.5 pt-1.5">
                              {m.cards.map((card) => (
                                <button
                                  key={card.slug}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSlug(card.slug);
                                    setDetail(card);
                                  }}
                                  className="oxd-card oxd-card--interactive group relative flex w-full items-center justify-between gap-3 text-left active:scale-[0.99]"
                                >
                                  {/* Left: Title, description, price */}
                                  <div className="flex min-w-0 flex-1 flex-col gap-1 pl-2 py-1">
                                    <h4 className="font-[family-name:var(--font-display)] text-[1.0625rem] font-semibold leading-tight text-ink transition-colors group-hover:text-brass">
                                      {card.title}
                                    </h4>

                                    {card.desc ? (
                                      <p className="line-clamp-3 text-[0.8125rem] leading-relaxed text-ink/80">
                                        {card.desc}
                                      </p>
                                    ) : null}

                                    {card.price ? (
                                      <div className="pt-0.5">
                                        <span className="font-[family-name:var(--font-mono)] text-[0.78125rem] font-semibold text-ink">
                                          From {card.price}
                                        </span>
                                      </div>
                                    ) : null}
                                  </div>

                                  {/* Right: Square image */}
                                  {card.imageUrl ? (
                                    <div className="oxd-card__media relative h-20 w-20 flex-none sm:h-22 sm:w-22">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={card.imageUrl}
                                        alt={card.title}
                                        loading="lazy"
                                        crossOrigin="anonymous"
                                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        onError={(e) => {
                                          const destSlug = card.slug.split("-")[0];
                                          (e.currentTarget as HTMLImageElement).src = `/media/${destSlug}/hero-portrait-640.webp`;
                                        }}
                                      />
                                    </div>
                                  ) : null}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  {loading && (
                    <div className="flex w-full justify-start">
                      <div className="rounded-2xl rounded-tl-sm border border-paper-line bg-paper-50 px-2 py-1 shadow-2xs">
                        <TypingDots />
                      </div>
                    </div>
                  )}
                  <div ref={messagesEnd} />
                </div>
              )}
            </div>

            {/* Input area — Pill rounded with vertical centered text & circular up-arrow button */}
            <div className="flex-none p-3.5 pt-1">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex items-center gap-2 rounded-full border border-ink/15 bg-paper-50 pl-4 pr-1.5 py-1 transition-all focus-within:border-ink/40 focus-within:bg-white focus-within:shadow-xs"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Where would you like to go…"
                  className="flex-1 bg-transparent py-2 text-[0.875rem] text-ink outline-none placeholder:text-ink/40"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label="Send message"
                  className="grid h-8 w-8 flex-none place-items-center rounded-full bg-ink text-ivory transition-transform hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="12" y1="19" x2="12" y2="5" />
                    <polyline points="5 12 12 5 19 12" />
                  </svg>
                </button>
              </form>
            </div>
          </div>

          {/* ── Right Column: Map & Detail Section (desktop) ───── */}
          <div className="relative hidden flex-1 overflow-hidden lg:block bg-paper-50">
            <WidgetErrorBoundary title="Map preview unavailable" description="You can still browse and open all recommended trips in the chat panel.">
              {/* Google Map - defaults to whole India, updates to target location as chat proceeds */}
              <PlannerMap
                cards={allCards}
                activeSlug={selectedSlug ?? detail?.slug ?? undefined}
                onSelectCard={(c) => {
                  setSelectedSlug(c.slug);
                  setDetail(c);
                }}
              />
            </WidgetErrorBoundary>

            {/* Detail panel: sits on TOP OF the map section ONLY, hiding the map */}
            {detail && (
              <div className="absolute inset-0 z-20 bg-white">
                <DetailPanel
                  card={detail}
                  onClose={() => setDetail(null)}
                  onNavigate={() => {
                    setDetail(null);
                    close();
                  }}
                  saved={isSaved(detail)}
                  onSave={() => toggleSave(detail)}
                  onAddToTrip={() => {
                    toggleSave(detail);
                    setDetail(null);
                  }}
                />
              </div>
            )}
          </div>

          {/* ── Mobile detail overlay (below lg only) ──────────── */}
          {detail && (
            <div className="absolute inset-0 z-30 block bg-white lg:hidden">
              <DetailPanel
                card={detail}
                onClose={() => setDetail(null)}
                onNavigate={() => {
                  setDetail(null);
                  close();
                }}
                saved={isSaved(detail)}
                onSave={() => toggleSave(detail)}
                onAddToTrip={() => {
                  toggleSave(detail);
                  setDetail(null);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
