"use client";

import { useState } from "react";
import Link from "next/link";

type Phase =
  | { kind: "ask" }
  | { kind: "working"; action: "unsubscribe" | "resubscribe" }
  | { kind: "unsubscribed" }
  | { kind: "subscribed" }
  | { kind: "suppressed" }
  | { kind: "error"; action: "unsubscribe" | "resubscribe"; message: string };

/**
 * One decision, one button. Nothing happens until the reader presses it, so a
 * mail scanner opening the link can't unsubscribe anyone. Pressing twice is harmless.
 */
export function UnsubscribePanel({ token, sendId }: { token: string; sendId?: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: "ask" });

  if (token === "test") {
    return (
      <Copy title="This came from a test email">
        Test copies have no real unsubscribe link, so there&rsquo;s nothing to change here.
      </Copy>
    );
  }

  async function run(action: "unsubscribe" | "resubscribe") {
    setPhase({ kind: "working", action });
    try {
      const res = await fetch("/api/newsletter/unsubscribe/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, s: sendId, action }),
      });
      const json = (await res.json().catch(() => null)) as { data?: { status?: string }; error?: string } | null;
      if (!res.ok || !json?.data) throw new Error(json?.error || "Something went wrong");
      const status = json.data.status;
      setPhase(
        status === "SUBSCRIBED" ? { kind: "subscribed" } : status === "UNSUBSCRIBED" ? { kind: "unsubscribed" } : { kind: "suppressed" }
      );
    } catch (e) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      setPhase({
        kind: "error",
        action,
        message: offline ? "You seem to be offline. Reconnect and try again." : e instanceof Error ? e.message : "Something went wrong",
      });
    }
  }

  const busy = phase.kind === "working";

  if (phase.kind === "unsubscribed") {
    return (
      <Copy title="You won't get our letters any more">
        We&rsquo;ve removed you from the list. Booking emails, like confirmations and trip updates, still reach you.
        <Action onClick={() => run("resubscribe")} variant="ghost">
          I changed my mind
        </Action>
      </Copy>
    );
  }
  if (phase.kind === "subscribed") {
    return (
      <Copy title="You're back on the list">
        Our next letter will reach you. <Link href="/" className="underline underline-offset-4 hover:text-crimson">Back to the site</Link>
      </Copy>
    );
  }
  if (phase.kind === "suppressed") {
    return (
      <Copy title="You're not on our list">
        This address isn&rsquo;t getting our letters. Write to us from the help page if that&rsquo;s a mistake.
      </Copy>
    );
  }

  const action = phase.kind === "error" ? phase.action : "unsubscribe";
  return (
    <Copy title="Stop getting our letters?">
      You&rsquo;ll stop getting trip news and monthly letters. Booking emails still reach you.
      <Action onClick={() => run(action)} busy={busy}>
        {busy ? "One moment" : action === "resubscribe" ? "Add me back" : "Unsubscribe"}
      </Action>
      <p role="status" aria-live="polite" className="mt-3 min-h-5 text-[0.875rem] text-crimson">
        {phase.kind === "error" ? phase.message : ""}
      </p>
    </Copy>
  );
}

function Copy({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-[2.25rem] font-light leading-[1.1] tracking-tight text-ink">
        {title}
      </h1>
      <div className="mt-4 text-[1rem] leading-relaxed text-ink-soft">{children}</div>
    </div>
  );
}

function Action({
  onClick,
  busy = false,
  variant = "solid",
  children,
}: {
  onClick: () => void;
  busy?: boolean;
  variant?: "solid" | "ghost";
  children: React.ReactNode;
}) {
  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-busy={busy}
        className={`${variant === "solid" ? "btn btn-crimson" : "btn btn-ghost-paper"} !h-12 min-w-44 !px-7 !text-[0.875rem] disabled:cursor-wait disabled:opacity-70`}
      >
        {children}
      </button>
    </div>
  );
}
