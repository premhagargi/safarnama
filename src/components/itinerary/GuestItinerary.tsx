"use client";

/**
 * The guest's itinerary: a plan to read from top to bottom, with the price
 * beside it and one clear choice at the end. The answer bar keeps the same
 * height in every state so nothing on the page jumps when it changes.
 */
import { useId, useState } from "react";
import { toast } from "sonner";
import { api, guestMessage } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import type { PlanDay } from "@/lib/itinerary/days";
import type { PublicItinerary } from "@/lib/itinerary/types";

type Action = "accept" | "changes" | "decline";

const DONE: Record<Action, { title: string; description: string }> = {
  accept: { title: "Plan accepted", description: "We'll be in touch to book it." },
  changes: { title: "Changes sent", description: "The team will send you a new version." },
  decline: { title: "Plan declined", description: "Thanks for letting us know." },
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dayDate = (start: string | null, n: number) => {
  if (!start) return null;
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
};
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export function GuestItinerary({ initial, token }: { initial: PublicItinerary; token: string }) {
  const [it, setIt] = useState(initial);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [dialog, setDialog] = useState<null | "changes" | "decline">(null);
  const [note, setNote] = useState("");
  const intent = useIntentKey();
  const noteId = useId();
  const titleId = useId();

  const respond = async (action: Action, text = "") => {
    setBusy(action);
    setError(null);
    try {
      const body = { t: token, action, note: text };
      const res = await api<{ itinerary: PublicItinerary }>(`/api/itineraries/${encodeURIComponent(it.reference)}/respond`, {
        body,
        idempotencyKey: intent.keyFor({ action, text }),
      });
      intent.reset();
      setIt(res.itinerary);
      setConfirming(false);
      setDialog(null);
      setNote("");
      toast.success(DONE[action].title, { description: DONE[action].description });
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    } catch (e) {
      const message = guestMessage(e, "That didn't go through. Try again.");
      setError(message);
      toast.error("Your answer wasn't sent", { description: message });
    } finally {
      setBusy(null);
    }
  };

  const open = it.status === "SENT" || it.status === "CHANGES_REQUESTED";
  const canAccept = open && !it.expired;
  const days = it.plan.length;
  const name = firstName(it.customerName);

  return (
    <main className="surface-paper min-h-svh pb-40 pt-10 lg:pt-16">
      <div className="wrap grid max-w-5xl gap-10">
        <header className="grid gap-4 border-b border-paper-line pb-8">
          <p className="t-meta text-brass">{name ? `A plan for ${name}` : "Your plan"}</p>
          <h1 className="t-display-l text-ink">{it.title}</h1>
          <p className="tnum text-[1.0625rem] text-ink-muted">
            {[`${days} ${days === 1 ? "day" : "days"}`, `${it.travellers} ${it.travellers === 1 ? "traveller" : "travellers"}`, it.startDate ? `from ${longDate(it.startDate)}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <StatusNote it={it} />
        </header>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
          <div className="grid gap-10">
            {it.intro && <p className="max-w-2xl whitespace-pre-line text-[1.0625rem] leading-relaxed text-ink-soft">{it.intro}</p>}
            <ol className="grid gap-8" aria-label="Day by day">
              {it.plan.map((d, i) => (
                <Day key={d.id} day={d} n={i + 1} date={dayDate(it.startDate, i)} />
              ))}
            </ol>
          </div>

          <aside className="grid gap-5 lg:sticky lg:top-24">
            <section className="rounded-3xl border border-paper-line bg-paper-0 p-6" aria-label="Price">
              <p className="t-meta text-ink-muted">Price</p>
              {it.priceTotal === null ? (
                <p className="mt-2 text-[1.0625rem] text-ink">On request. We&rsquo;ll confirm it with you.</p>
              ) : (
                <>
                  <p className="tnum mt-2 font-[family-name:var(--font-display)] text-[2rem] font-bold leading-none text-ink">{inr(it.priceTotal)}</p>
                  <p className="mt-1.5 text-[0.875rem] text-ink-muted">
                    for {it.travellers === 1 ? "one traveller" : `all ${it.travellers} travellers`}
                    {it.priceNote ? `. ${it.priceNote}` : ""}
                  </p>
                </>
              )}
              {it.validUntil && (
                <p className={`mt-4 border-t border-paper-line pt-3 text-[0.875rem] ${it.expired ? "font-semibold text-warn-paper" : "text-ink-muted"}`}>
                  {it.expired ? `This price was held until ${longDate(it.validUntil)}.` : `Price held until ${longDate(it.validUntil)}.`}
                </p>
              )}
            </section>
            {(it.included.length > 0 || it.excluded.length > 0) && (
              <section className="grid gap-5 rounded-3xl border border-paper-line bg-paper-0 p-6" aria-label="What's included">
                {it.included.length > 0 && <Lines title="Included" items={it.included} mark="check" />}
                {it.excluded.length > 0 && <Lines title="Not included" items={it.excluded} mark="minus" />}
              </section>
            )}
          </aside>
        </div>
      </div>

      {open && (
        <div data-toast-clearance className="fixed inset-x-0 bottom-0 z-40 border-t border-paper-line bg-paper-50">
          <div className="wrap flex min-h-[5.5rem] max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <p className="min-w-0 flex-1 basis-56 text-[0.9375rem] text-ink" aria-live="polite">
              {error && !dialog ? (
                <span className="font-semibold text-terracotta">{error}</span>
              ) : confirming ? (
                <>
                  <span className="font-semibold">Accept this plan?</span> <span className="text-ink-muted">We&rsquo;ll get in touch to book it.</span>
                </>
              ) : it.expired ? (
                "The price on this plan has lapsed. Ask us for changes and we'll send a fresh one."
              ) : it.status === "CHANGES_REQUESTED" ? (
                "We have your notes. You can still accept this version as it is."
              ) : (
                "Happy with it, or want something changed?"
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {confirming ? (
                <>
                  <button type="button" className="btn btn-ghost-paper" onClick={() => setConfirming(false)} disabled={busy !== null}>
                    Not yet
                  </button>
                  <button type="button" className="btn btn-crimson min-w-[9.5rem] justify-center" onClick={() => respond("accept")} disabled={busy !== null} aria-busy={busy === "accept" || undefined}>
                    {busy === "accept" ? <Spinner size={16} /> : "Yes, accept"}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="t-body-sm px-2 py-2 text-ink-muted underline underline-offset-4 hover:text-ink" onClick={() => setDialog("decline")}>
                    Decline
                  </button>
                  <button type="button" className="btn btn-ghost-paper" onClick={() => setDialog("changes")}>
                    Ask for changes
                  </button>
                  {canAccept && (
                    <button type="button" className="btn btn-crimson" onClick={() => setConfirming(true)}>
                      Accept plan
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={dialog !== null}
        onClose={() => {
          setDialog(null);
          setError(null);
        }}
        busy={busy !== null}
        labelledBy={titleId}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost-paper" onClick={() => setDialog(null)} disabled={busy !== null}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary-paper min-w-[10rem] justify-center"
              disabled={busy !== null || (dialog === "changes" && note.trim().length < 3)}
              aria-busy={busy !== null || undefined}
              onClick={() => dialog && respond(dialog, note)}
            >
              {busy ? <Spinner size={16} /> : dialog === "changes" ? "Send my notes" : "Decline plan"}
            </button>
          </div>
        }
      >
        <div className="grid gap-4 p-1">
          <h2 id={titleId} className="t-heading-l text-ink">
            {dialog === "decline" ? "Decline this plan?" : "What should we change?"}
          </h2>
          <p className="text-ink-muted">
            {dialog === "decline"
              ? "We'll stop working on it. A line on why helps us, but it's up to you."
              : "Days, pace, stays, budget: tell us in your own words and we'll send a new version."}
          </p>
          <div className="field">
            <label htmlFor={noteId}>{dialog === "decline" ? "Why (optional)" : "Your notes"}</label>
            <textarea id={noteId} rows={5} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <p className="h-5 text-[0.875rem] font-semibold text-terracotta" role="alert">
            {dialog ? error ?? "" : ""}
          </p>
        </div>
      </Modal>
    </main>
  );
}

function StatusNote({ it }: { it: PublicItinerary }) {
  const when = it.respondedAt ? new Date(it.respondedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" }) : "";
  if (it.status === "ACCEPTED")
    return (
      <p className="flex items-start gap-2 rounded-2xl border border-ok-paper/30 bg-ok-paper/5 p-4 text-[0.9375rem] text-ink">
        <Icon name="checkCircle" size={18} className="mt-0.5 shrink-0 text-ok-paper" />
        <span>
          You accepted this plan{when ? ` on ${when}` : ""}. We&rsquo;ll get in touch to book it.
        </span>
      </p>
    );
  if (it.status === "DECLINED")
    return <p className="rounded-2xl border border-paper-line bg-paper-100 p-4 text-[0.9375rem] text-ink">You declined this plan{when ? ` on ${when}` : ""}. Thanks for telling us.</p>;
  if (it.status === "CHANGES_REQUESTED")
    return (
      <div className="rounded-2xl border border-paper-line bg-paper-100 p-4 text-[0.9375rem] text-ink">
        <p className="font-semibold">You asked for changes{when ? ` on ${when}` : ""}. We&rsquo;re on it.</p>
        {it.response && <p className="mt-1 whitespace-pre-line text-ink-muted">&ldquo;{it.response}&rdquo;</p>}
      </div>
    );
  return null;
}

function Day({ day, n, date }: { day: PlanDay; n: number; date: string | null }) {
  return (
    <li className="grid gap-4 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6">
      <div className="flex items-baseline gap-3 sm:block">
        <p className="t-meta text-ink">Day {n}</p>
        {date && <p className="tnum text-[0.875rem] text-ink-muted sm:mt-1">{date}</p>}
      </div>
      <div className="grid gap-4 border-b border-paper-line pb-8">
        <h2 className="font-[family-name:var(--font-display)] text-[1.5rem] font-bold leading-tight text-ink">{day.title}</h2>
        {day.rows.length > 0 && (
          <ul className="grid gap-3.5">
            {day.rows.map((r) => (
              <li key={r.id} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 text-[0.9375rem] leading-snug">
                <span className="tnum pt-px font-semibold text-ink-muted">{r.time}</span>
                <span>
                  <span className={r.kind === "experience" ? "font-bold text-ink" : "text-ink-soft"}>{r.title}</span>
                  {r.line && <span className="mt-0.5 block text-ink-muted">{r.line}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {day.stay && (
          <p className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
            <Icon name="pin" size={14} className="shrink-0" />
            Night at {day.stay}
          </p>
        )}
      </div>
    </li>
  );
}

function Lines({ title, items, mark }: { title: string; items: string[]; mark: "check" | "minus" }) {
  return (
    <div>
      <p className="t-meta text-ink-muted">{title}</p>
      <ul className="mt-3 grid gap-2 text-[0.9375rem] text-ink-soft">
        {items.map((x, i) => (
          <li key={i} className="grid grid-cols-[1rem_minmax(0,1fr)] gap-2">
            <Icon name={mark} size={14} className={`mt-1 ${mark === "check" ? "text-ok-paper" : "text-ink-muted"}`} />
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}
