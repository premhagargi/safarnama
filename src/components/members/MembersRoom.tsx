"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { ApiError, api, fetchJsonWithTimeout, guestMessage } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { openClubDesk } from "@/components/club/ClubDeskModal";
import { toast } from "sonner";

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
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <Spinner size={24} className="text-champagne" />
        <p className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.14em] text-ivory-muted">
          Verifying session…
        </p>
      </div>
    );
  }

  return me ? <SignedIn me={me} onSignedOut={() => setMe(null)} /> : <Door onSignedIn={load} />;
}

/* ── Signed out: Simple & Subtle Login / Register ─────────────────── */

function Door({ onSignedIn }: { onSignedIn: () => void }) {
  const id = useId();
  const [tab, setTab] = useState<"in" | "join">("in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  /** Set once we've emailed a code; the account is created when they type it. */
  const [challenge, setChallenge] = useState<{ token: string; email: string } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#join") {
      setTab("join");
    }
  }, []);

  async function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const identifier = String(f.get("identifier") || "").trim();
    const password = String(f.get("password") || "");

    if (!identifier || !password) {
      const msg = "Please enter your email or phone and password.";
      setError(msg);
      toast.error("Missing credentials", { description: msg });
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", {
        body: { email: identifier, password },
      });
      toast.success("Welcome back", { description: "You are signed in to the Members' Room." });
      onSignedIn();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "Invalid email, phone, or password."
          : guestMessage(err, "Could not connect to the Members' Room.");
      setError(msg);
      toast.error("Couldn't sign you in", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  async function join(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") || "");
    const name = String(f.get("name") || "").trim();
    const email = String(f.get("email") || "").trim();
    const phone = String(f.get("phone") || "").trim();

    if (!name || !email) {
      const msg = "Please provide your name and email.";
      setError(msg);
      toast.error("Incomplete details", { description: msg });
      return;
    }
    if (password.length < 6) {
      const msg = "Password must be at least 6 characters.";
      setError(msg);
      toast.error("Password too short", { description: msg });
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (!challenge || challenge.email !== email.toLowerCase()) {
        const sent = await api<{ challengeToken: string }>("/api/auth/otp/send", { body: { email, purpose: "account" } });
        setChallenge({ token: sent.challengeToken, email: email.toLowerCase() });
        toast.success("Check your email", { description: `We sent a 6-digit code to ${email}.` });
        return;
      }
      await api("/api/auth/register", {
        body: { name, email, phone, password, code: String(f.get("code") || "").trim(), challengeToken: challenge.token },
      });
      toast.success("Account created", { description: "Welcome to One X Destiny." });
      onSignedIn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setTab("in");
        const msg = "You already have an account. Please sign in.";
        setError(msg);
        toast.info("Account exists", { description: msg });
      } else {
        const msg = guestMessage(err, "That didn't go through. Try again.");
        setError(msg);
        toast.error("Registration failed", { description: msg });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      {/* Segmented Switcher */}
      <div className="mb-6 flex rounded-full border border-white/10 bg-night-950/70 p-1">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "in"}
          onClick={() => {
            setTab("in");
            setError(null);
          }}
          className={`flex-1 rounded-full py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition-all duration-quick ${
            tab === "in"
              ? "bg-night-800 text-ivory shadow-xs border border-white/10"
              : "text-ivory-muted hover:text-ivory"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "join"}
          onClick={() => {
            setTab("join");
            setError(null);
          }}
          className={`flex-1 rounded-full py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition-all duration-quick ${
            tab === "join"
              ? "bg-night-800 text-ivory shadow-xs border border-white/10"
              : "text-ivory-muted hover:text-ivory"
          }`}
        >
          Create Account
        </button>
      </div>

      {tab === "in" ? (
        <form onSubmit={signIn} className="grid gap-4.5" noValidate>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-i`} className="t-meta text-[0.6875rem] text-ivory-muted">
              Email or phone
            </label>
            <input
              id={`${id}-i`}
              name="identifier"
              type="text"
              autoComplete="username"
              placeholder="e.g. name@domain.com or +91..."
              required
              className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 px-4.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
            />
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={`${id}-pw`} className="t-meta text-[0.6875rem] text-ivory-muted">
                Password
              </label>
              <Link
                href="/support/"
                className="text-xs text-ivory-muted hover:text-champagne transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id={`${id}-pw`}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 pl-4.5 pr-11 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ivory-muted hover:text-ivory p-1 focus:outline-none"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <Icon name="eyeOff" size={16} strokeWidth={1.8} />
                ) : (
                  <Icon name="eye" size={16} strokeWidth={1.8} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn btn-primary-night mt-1 h-12 w-full flex items-center justify-center gap-2 rounded-full text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
          >
            {busy ? (
              <>
                <Spinner size={16} className="text-night-900" />
                <span>Entering…</span>
              </>
            ) : (
              <span>Enter the Members&rsquo; Room</span>
            )}
          </button>

          <div className="mt-3 flex flex-col items-center justify-center gap-1.5 text-center text-xs text-ivory-muted">
            <p>
              Not a member yet?{" "}
              <button
                type="button"
                onClick={() => openClubDesk("join")}
                className="text-champagne font-medium hover:underline"
              >
                Request an invitation
              </button>
            </p>
          </div>
        </form>
      ) : (
        <form onSubmit={join} className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-n`} className="t-meta text-[0.6875rem] text-ivory-muted">
              Full name
            </label>
            <input
              id={`${id}-n`}
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Your full name"
              required
              className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 px-4.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${id}-e`} className="t-meta text-[0.6875rem] text-ivory-muted">
              Email address
            </label>
            <input
              id={`${id}-e`}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@domain.com"
              required
              className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 px-4.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${id}-p`} className="t-meta text-[0.6875rem] text-ivory-muted">
              Phone / WhatsApp
            </label>
            <input
              id={`${id}-p`}
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 px-4.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
            />
            <p className="text-[0.6875rem] text-ivory-muted">
              Use the phone you travel with so your journeys and credits link automatically.
            </p>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${id}-np`} className="t-meta text-[0.6875rem] text-ivory-muted">
              Password (min. 6 characters)
            </label>
            <div className="relative">
              <input
                id={`${id}-np`}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={6}
                required
                className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 pl-4.5 pr-11 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ivory-muted hover:text-ivory p-1 focus:outline-none"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <Icon name="eyeOff" size={16} strokeWidth={1.8} />
                ) : (
                  <Icon name="eye" size={16} strokeWidth={1.8} />
                )}
              </button>
            </div>
          </div>

          {challenge && (
            <div className="grid gap-1.5">
              <label htmlFor={`${id}-code`} className="t-meta text-[0.6875rem] text-ivory-muted">
                6-digit code from your email
              </label>
              <input
                id={`${id}-code`}
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                required
                className="h-12 w-full rounded-full border border-white/10 bg-night-950/60 px-4.5 text-[16px] tracking-[0.3em] text-ivory outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
              />
              <button
                type="button"
                onClick={() => setChallenge(null)}
                className="min-h-11 justify-self-start text-xs text-ivory-muted underline underline-offset-4 hover:text-ivory"
              >
                No code? Send it again
              </button>
            </div>
          )}

          <p className="text-[0.75rem] leading-relaxed text-ivory-muted">
            By creating an account you agree to the{" "}
            <Link href="/terms/" target="_blank" className="underline underline-offset-2">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy/" target="_blank" className="underline underline-offset-2">
              privacy policy
            </Link>
            .
          </p>

          {error && (
            <p role="alert" className="rounded-2xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn btn-primary-night mt-1 h-12 w-full flex items-center justify-center gap-2 rounded-full text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
          >
            {busy ? (
              <>
                <Spinner size={16} className="text-night-900" />
                <span>{challenge ? "Creating…" : "Sending code…"}</span>
              </>
            ) : (
              <span>{challenge ? "Create account" : "Email me a code"}</span>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

/* ── Signed in: Member Status & Privileges Dashboard ───────────────── */

function SignedIn({ me, onSignedOut }: { me: Me; onSignedOut: () => void }) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [loadingStanding, setLoadingStanding] = useState(!!me.phone);
  const [signingOut, setSigningOut] = useState(false);
  const first = (me.name || me.email).split(" ")[0];
  const isAdmin = me.role === "ADMIN" || me.role === "SUPER_ADMIN";

  useEffect(() => {
    if (!me.phone) return;
    const ctrl = new AbortController();
    fetchJsonWithTimeout<Standing>("/api/club/status/", {
      method: "POST",
      body: { phone: me.phone },
      signal: ctrl.signal,
      timeoutMs: 12000,
    })
      .then((d) => {
        if (!ctrl.signal.aborted) setStanding(d);
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        const msg =
          guestMessage(err, "We couldn't reach the membership ledger just now.");
        setStanding({ found: false, error: msg });
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoadingStanding(false);
      });
    return () => ctrl.abort();
  }, [me.phone]);

  async function signOut() {
    setSigningOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      toast.success("Signed out");
      onSignedOut();
    } catch (err) {
      toast.error("Couldn't sign you out", { description: guestMessage(err, "Check your connection and try again.") });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="grid gap-7 w-full">
      {/* Header Profile Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="grid gap-1">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
            <p className="t-meta text-champagne text-[0.6875rem] uppercase tracking-[0.16em]">Member Access</p>
          </div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-light text-ivory">
            Welcome back, {first}.
          </h2>
          <p className="text-xs text-ivory-muted">
            {me.email}
            {me.phone ? ` · ${me.phone}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-ivory-muted transition-colors hover:border-champagne/40 hover:text-ivory disabled:opacity-50"
        >
          {signingOut && <Spinner size={14} className="text-ivory" />}
          <span>Sign out</span>
        </button>
      </div>

      {/* Standing Card */}
      {loadingStanding ? (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-white/10 bg-night-950/40 p-8">
          <Spinner size={18} className="text-champagne" />
          <span className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-wider text-ivory-muted">
            Consulting the membership ledger…
          </span>
        </div>
      ) : standing?.found ? (
        <div className="overflow-hidden rounded-3xl border border-champagne/40 bg-gradient-to-br from-[#2a241b] via-[#1a1712] to-[#0f0d0a] p-6 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-champagne/20 pb-4">
            <div>
              <p className="font-[family-name:var(--font-mono)] text-[0.625rem] tracking-[0.2em] text-champagne uppercase">
                {standing.statusLabel || "Active Standing"}
              </p>
              <h3 className="mt-1 font-[family-name:var(--font-display)] text-xl sm:text-2xl font-light text-ivory">
                {standing.tier}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <p className="font-[family-name:var(--font-mono)] text-sm tracking-[0.16em] text-champagne font-semibold">
                {standing.memberNumber}
              </p>
              {standing.memberNumber && (
                <button
                  type="button"
                  onClick={() => {
                    if (navigator?.clipboard) {
                      navigator.clipboard.writeText(standing.memberNumber || "");
                      toast.success("Member number copied", { description: standing.memberNumber });
                    }
                  }}
                  className="rounded-full border border-champagne/30 px-2.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] text-champagne/80 hover:text-champagne hover:border-champagne transition-colors cursor-pointer"
                  title="Copy Member Number"
                >
                  Copy
                </button>
              )}
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 border-b border-champagne/15 pb-4">
            <div>
              <dt className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted">
                Journey credit
              </dt>
              <dd className="mt-0.5 text-lg font-semibold text-ivory">{standing.credits}</dd>
            </div>
            <div>
              <dt className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted">
                Journeys completed
              </dt>
              <dd className="mt-0.5 text-lg font-semibold text-ivory">{standing.completedTrips}</dd>
            </div>
          </dl>

          {!!standing.perks?.length && (
            <ul className="mt-4 grid gap-2 text-xs text-ivory/85">
              {standing.perks.map((p) => (
                <li key={p} className="flex items-center gap-2.5">
                  <span className="h-1 w-1 flex-none rounded-full bg-champagne" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="grid gap-2 rounded-3xl border border-white/10 bg-night-950/50 p-6 text-center sm:text-left">
          <p className="t-meta text-champagne text-[0.6875rem] uppercase tracking-wider">Your standing</p>
          <p className="font-[family-name:var(--font-display)] text-lg font-light text-ivory">
            {me.phone
              ? "Membership activates after your first completed journey."
              : "Add your phone number to link your journeys."}
          </p>
          <p className="text-xs text-ivory-muted leading-relaxed">
            {standing?.error ??
              "Complete one tour or vacation to unlock priority booking, journey credits, and your physical member pass."}
          </p>
        </div>
      )}

      {/* Member Navigation Shortcuts */}
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { href: "/tours/", title: "Tours & Vacations", desc: "Private departures and early season booking." },
          { href: "/support/", title: "Help", desc: "Questions about a booking, a payment or a trip." },
          isAdmin
            ? { href: "/admin/", title: "Admin Portal", desc: "Bookings, inquiries and Scout network." }
            : me.scout
            ? { href: "/scouts/", title: "Scout Network", desc: "Your referrals, invites, and rewards." }
            : { href: "/club/", title: "Club Privileges", desc: "Overview of privileges and member guidelines." },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-night-950/40 p-4 transition-all hover:border-champagne/40 hover:bg-night-900"
          >
            <div>
              <p className="font-[family-name:var(--font-display)] text-base font-light text-ivory group-hover:text-champagne transition-colors">
                {item.title}
              </p>
              <p className="mt-1 text-xs text-ivory-muted leading-normal">{item.desc}</p>
            </div>
            <span className="mt-3 text-xs text-champagne font-semibold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Open <span>→</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
