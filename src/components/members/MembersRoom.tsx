"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { ApiError, api } from "@/lib/client-api";

/**
 * The Members' Room. Wires the existing auth API to a traveller-facing UI:
 *
 *   GET  /api/auth/me        who is signed in
 *   POST /api/auth/login     sign in (email or phone + password)
 *   POST /api/auth/register  create a member account (had no UI before)
 *   POST /api/auth/logout    sign out
 *   POST /api/club/status    standing, tier and credits for the member's phone
 */

type Me = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: string;
  createdAt?: string;
  scout?: { id: string } | null;
};

type Standing = {
  found: boolean;
  firstName?: string;
  tier?: string;
  memberNumber?: string;
  credits?: string;
  completedTrips?: number;
  statusLabel?: string;
  perks?: string[];
  message?: string;
  error?: string;
};

export function MembersRoom() {
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);

  const load = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/auth/me"));
    } catch {
      setMe(null);
    } finally {
      setChecked(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!checked) {
    return (
      <div className="grid min-h-[320px] place-items-center">
        <p className="t-meta text-ivory-muted">Opening the door…</p>
      </div>
    );
  }

  return me ? <SignedIn me={me} onSignedOut={() => setMe(null)} /> : <Door onSignedIn={load} />;
}

/* ── Signed out: sign in / create account ──────────────────────────── */

function Door({ onSignedIn }: { onSignedIn: () => void }) {
  const id = useId();
  const [tab, setTab] = useState<"in" | "join">("in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (window.location.hash === "#join") setTab("join");
  }, []);

  async function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", {
        body: { email: String(f.get("identifier") || "").trim(), password: String(f.get("password") || "") },
      });
      onSignedIn();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "That email or phone and password don't match our records."
          : err instanceof ApiError
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  async function join(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") || "");
    if (password.length < 6) return setError("Choose a password of at least 6 characters.");
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/register", {
        body: {
          name: String(f.get("name") || "").trim(),
          email: String(f.get("email") || "").trim(),
          phone: String(f.get("phone") || "").trim(),
          password,
        },
      });
      onSignedIn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setTab("in");
        setError("You already have an account with us — sign in below.");
      } else setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const tabBtn = (key: "in" | "join", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => {
        setTab(key);
        setError(null);
      }}
      className={`relative pb-3 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] transition-colors ${
        tab === key ? "text-ivory" : "text-ivory-muted hover:text-ivory"
      }`}
    >
      {label}
      <span className={`absolute inset-x-0 -bottom-px h-px bg-champagne transition-transform duration-500 ${tab === key ? "scale-x-100" : "scale-x-0"}`} />
    </button>
  );

  return (
    <div className="grid gap-8">
      <div role="tablist" aria-label="Members" className="flex gap-8 border-b border-night-line">
        {tabBtn("in", "Sign in")}
        {tabBtn("join", "Create an account")}
      </div>

      {tab === "in" ? (
        <form onSubmit={signIn} className="grid gap-5" noValidate>
          <div className="field">
            <label htmlFor={`${id}-i`}>Email or phone</label>
            <input id={`${id}-i`} name="identifier" autoComplete="username" required />
          </div>
          <div className="field">
            <label htmlFor={`${id}-pw`}>Password</label>
            <input id={`${id}-pw`} name="password" type="password" autoComplete="current-password" required />
          </div>
          {error && <p role="alert" className="text-[0.9375rem] text-terracotta">{error}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy} className="btn btn-primary-night">
              {busy ? "Signing in…" : "Enter the Members' Room"}
            </button>
            <Link href="/support/" className="text-[0.875rem] text-ivory-muted underline-offset-4 hover:text-ivory hover:underline">
              Forgotten your password?
            </Link>
          </div>
        </form>
      ) : (
        <form onSubmit={join} className="grid gap-5" noValidate>
          <div className="field">
            <label htmlFor={`${id}-n`}>Full name</label>
            <input id={`${id}-n`} name="name" autoComplete="name" required />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="field">
              <label htmlFor={`${id}-e`}>Email</label>
              <input id={`${id}-e`} name="email" type="email" autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor={`${id}-p`}>Phone / WhatsApp</label>
              <input id={`${id}-p`} name="phone" type="tel" autoComplete="tel" placeholder="+91" />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-np`}>Choose a password</label>
            <input id={`${id}-np`} name="password" type="password" autoComplete="new-password" minLength={6} required />
          </div>
          <p className="text-[0.8125rem] leading-relaxed text-ivory-muted">
            Use the phone number you booked with: your journeys, credits and Club standing are kept against it.
          </p>
          {error && <p role="alert" className="text-[0.9375rem] text-terracotta">{error}</p>}
          <div>
            <button type="submit" disabled={busy} className="btn btn-primary-night">
              {busy ? "Creating…" : "Create my account"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ── Signed in ─────────────────────────────────────────────────────── */

function SignedIn({ me, onSignedOut }: { me: Me; onSignedOut: () => void }) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [loadingStanding, setLoadingStanding] = useState(!!me.phone);
  const first = (me.name || me.email).split(" ")[0];
  const isAdmin = me.role === "ADMIN" || me.role === "SUPER_ADMIN";

  useEffect(() => {
    if (!me.phone) return;
    let alive = true;
    // /api/club/status answers plain JSON (not the {success,data} envelope).
    fetch("/api/club/status/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: me.phone }),
    })
      .then((r) => r.json())
      .then((d: Standing) => alive && setStanding(d))
      .catch(() => alive && setStanding({ found: false, error: "We couldn't reach the membership ledger just now." }))
      .finally(() => alive && setLoadingStanding(false));
    return () => {
      alive = false;
    };
  }, [me.phone]);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      onSignedOut();
    }
  }

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-night-line pb-6">
        <div className="grid gap-2">
          <p className="t-meta text-champagne">Signed in</p>
          <p className="font-[family-name:var(--font-display)] text-[2.25rem] font-extralight leading-none">
            Welcome back, {first}.
          </p>
          <p className="text-[0.875rem] text-ivory-muted">{me.email}{me.phone ? ` · ${me.phone}` : ""}</p>
        </div>
        <button type="button" onClick={signOut} className="text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-ivory-muted hover:text-ivory">
          Sign out
        </button>
      </div>

      {/* Standing */}
      {loadingStanding ? (
        <p className="t-meta text-ivory-muted">Reading the ledger…</p>
      ) : standing?.found ? (
        <div className="relative overflow-hidden border border-champagne/40 bg-gradient-to-br from-[#2a241b] via-[#1a1712] to-[#0f0d0a] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="t-meta text-champagne">{standing.statusLabel}</p>
              <p className="mt-2 font-[family-name:var(--font-display)] text-[1.9rem] font-extralight leading-none">{standing.tier}</p>
            </div>
            <p className="font-[family-name:var(--font-mono)] text-[1.05rem] tracking-[0.16em] text-champagne">{standing.memberNumber}</p>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-6 border-t border-champagne/20 pt-5">
            <div>
              <dt className="t-meta text-ivory-muted">Journey credit</dt>
              <dd className="mt-1 text-[1.25rem] text-ivory">{standing.credits}</dd>
            </div>
            <div>
              <dt className="t-meta text-ivory-muted">Journeys completed</dt>
              <dd className="mt-1 text-[1.25rem] text-ivory">{standing.completedTrips}</dd>
            </div>
          </dl>
          {!!standing.perks?.length && (
            <ul className="mt-6 grid gap-2 text-[0.9375rem] text-ivory/85">
              {standing.perks.map((p) => (
                <li key={p} className="flex gap-3">
                  <span className="mt-2 h-1 w-1 flex-none rounded-full bg-champagne" />
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="grid gap-3 border border-night-line p-6 sm:p-8">
          <p className="t-meta text-champagne">Your standing</p>
          <p className="font-[family-name:var(--font-display)] text-[1.6rem] font-extralight leading-snug">
            {me.phone ? "Membership begins with your first completed journey." : "Add the phone number you travel with to see your standing."}
          </p>
          <p className="text-[0.9375rem] text-ivory-muted">
            {standing?.error ??
              "Complete one Expedition or Escape and the Club opens automatically — credits, priority dates and your brass tag."}
          </p>
        </div>
      )}

      {/* Shortcuts */}
      <ul className="grid gap-3 sm:grid-cols-2">
        {[
          { href: "/gatherings/", t: "Gatherings", d: "Request a seat at the next supper or Salon." },
          { href: "/tours/", t: "The Collection", d: "Dates open to members first, every season." },
          { href: "/support/", t: "Concierge & Support", d: "Raise a request or follow an open ticket." },
          isAdmin
            ? { href: "/admin/", t: "Admin dashboard", d: "Bookings, inquiries and Scouts." }
            : me.scout
            ? { href: "/scouts/", t: "Scout trail", d: "Your referrals and rewards." }
            : { href: "/club/", t: "The Club", d: "Tiers, privileges and the brass tag." },
        ].map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="group flex h-full items-start justify-between gap-4 border border-night-line p-5 transition-colors hover:border-champagne/50">
              <span className="grid gap-1">
                <span className="font-[family-name:var(--font-display)] text-[1.3rem] font-extralight text-ivory">{l.t}</span>
                <span className="text-[0.875rem] text-ivory-muted">{l.d}</span>
              </span>
              <span aria-hidden className="text-champagne transition-transform duration-300 group-hover:translate-x-1">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
