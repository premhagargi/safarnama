"use client";

import { Spot } from "@/components/art/Spot";
import { useRef, useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/client-api";
import { RATING_WORDS, REVIEW_MAX, REVIEW_NAME_MAX } from "@/lib/reviews/rules";

const STAR = "M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.45 6.19 20.5l1.11-6.47L2.6 9.45l6.5-.95Z";

export interface ReviewDraft {
  rating: number;
  body: string;
  displayName: string;
  publishConsent: boolean;
}

export function ReviewForm({
  token,
  tripName,
  draft,
  editing,
  googleUrl,
}: {
  token: string;
  tripName: string;
  draft: ReviewDraft;
  /** They've already sent one, and can still change it. */
  editing: boolean;
  googleUrl: string | null;
}) {
  const [form, setForm] = useState(draft);
  const [hover, setHover] = useState(0);
  const [phase, setPhase] = useState<"write" | "sending" | "sent">("write");
  const [problem, setProblem] = useState<{ field: "rating" | "body" | "displayName" | "form"; message: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const thanksRef = useRef<HTMLHeadingElement>(null);
  const set = (patch: Partial<ReviewDraft>) => setForm((f) => ({ ...f, ...patch }));
  const shown = hover || form.rating;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (phase === "sending") return;
    const missing = !form.rating
      ? ({ field: "rating", message: "Choose a star rating." } as const)
      : form.body.trim().length < 10
        ? ({ field: "body", message: "Tell us a little more, at least a sentence." } as const)
        : !form.displayName.trim()
          ? ({ field: "displayName", message: "Add the name to show with your review." } as const)
          : null;
    setProblem(missing);
    if (missing) {
      formRef.current?.querySelector<HTMLElement>(`[name="${missing.field}"]`)?.focus();
      return;
    }
    setPhase("sending");
    try {
      await api(`/api/reviews/write/${token}`, { body: { ...form } });
      setPhase("sent");
      requestAnimationFrame(() => thanksRef.current?.focus());
    } catch (err) {
      setPhase("write");
      setProblem({ field: "form", message: err instanceof ApiError ? err.message : "We couldn't save your review. Please try again." });
    }
  };

  if (phase === "sent") {
    return (
      <div className="grid justify-items-start gap-5">
        <Spot name="traveller_wave" className="max-w-[200px]" />
        <h1 ref={thanksRef} tabIndex={-1} className="t-display-m text-ink outline-none">
          Thank you, we&rsquo;ve got it.
        </h1>
        <p className="measure text-ink-soft">
          {form.publishConsent
            ? "We read each review before it goes on the trip page. Until then you can come back to this link and change it."
            : "We'll keep it between us. You can come back to this link and change it."}
        </p>
        {googleUrl && (
          <div className="mt-2 grid justify-items-start gap-4 rounded-3xl bg-paper-100 p-6">
            <p className="measure text-ink-soft">Would you say the same on Google? It helps people who haven&rsquo;t heard of us yet.</p>
            <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="btn btn-crimson">
              Review us on Google
            </a>
          </div>
        )}
        <button type="button" onClick={() => setPhase("write")} className="min-h-10 text-ink underline underline-offset-4">
          Change my review
        </button>
      </div>
    );
  }

  const errorFor = (field: string) =>
    problem?.field === field ? (
      <p id={`${field}-error`} role="alert" className="t-body-sm text-crimson">
        {problem.message}
      </p>
    ) : null;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-8">
      <div className="grid gap-3">
        <h1 className="t-display-m text-ink">How was {tripName}?</h1>
        <p className="measure text-ink-soft">
          {editing ? "Here's what you sent. Change anything you like." : "Tell the next guest what it was really like. The good, and what we should fix."}
        </p>
      </div>

      <fieldset className="grid gap-2">
        <legend className="sr-only">Your rating</legend>
        <div className="flex items-center gap-4">
          <div className="-ml-1.5 flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} onMouseEnter={() => setHover(n)} className="cursor-pointer p-1.5">
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  checked={form.rating === n}
                  onChange={() => {
                    set({ rating: n });
                    setProblem(null);
                  }}
                  aria-describedby={problem?.field === "rating" ? "rating-error" : undefined}
                  className="peer sr-only"
                />
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className={`h-9 w-9 rounded-lg stroke-crimson transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${n <= shown ? "fill-crimson" : "fill-transparent"}`}
                  strokeWidth={1.4}
                  strokeLinejoin="round"
                >
                  <path d={STAR} />
                </svg>
                <span className="sr-only">{`${n} ${n === 1 ? "star" : "stars"}, ${RATING_WORDS[n]}`}</span>
              </label>
            ))}
          </div>
          <span aria-hidden className="font-semibold text-ink">
            {RATING_WORDS[shown]}
          </span>
        </div>
        {errorFor("rating")}
      </fieldset>

      <div className="field">
        <label htmlFor="review-body">Your review</label>
        <textarea
          id="review-body"
          name="body"
          rows={7}
          maxLength={REVIEW_MAX}
          value={form.body}
          onChange={(e) => set({ body: e.target.value })}
          aria-invalid={problem?.field === "body" || undefined}
          aria-describedby={problem?.field === "body" ? "body-error" : undefined}
          placeholder="The stay, the food, the host, the pace. What would you tell a friend?"
        />
        {form.body.length > REVIEW_MAX - 200 && <p className="t-body-sm tnum text-ink-muted">{REVIEW_MAX - form.body.length} characters left</p>}
        {errorFor("body")}
      </div>

      <div className="field max-w-sm">
        <label htmlFor="review-name">Name to show</label>
        <input
          id="review-name"
          name="displayName"
          maxLength={REVIEW_NAME_MAX}
          value={form.displayName}
          onChange={(e) => set({ displayName: e.target.value })}
          autoComplete="given-name"
          aria-invalid={problem?.field === "displayName" || undefined}
          aria-describedby={problem?.field === "displayName" ? "displayName-error" : undefined}
        />
        {errorFor("displayName")}
      </div>

      <label className="check measure text-ink-soft">
        <input type="checkbox" checked={form.publishConsent} onChange={(e) => set({ publishConsent: e.target.checked })} />
        <span>You can publish my review and this name on the One X Destiny website. If I leave this empty, only the team reads it.</span>
      </label>

      <div className="grid justify-items-start gap-3">
        <button type="submit" disabled={phase === "sending"} aria-busy={phase === "sending"} className="btn btn-crimson min-w-48 disabled:cursor-wait disabled:opacity-70">
          {phase === "sending" ? "Sending" : editing ? "Save changes" : "Send my review"}
        </button>
        {errorFor("form")}
      </div>
    </form>
  );
}
