"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api, guestMessage } from "@/lib/client-api";
import { useSession } from "@/lib/scout-session";
import { toast } from "sonner";
import { useFormCheck } from "@/lib/form-check";

/**
 * Sign in for Scouts (and the team). Scout accounts are created by an admin,
 * who passes on a temporary password — there is deliberately no public
 * sign-up, so nobody can mint a referral link for themselves.
 */
export function ScoutEnter() {
  const router = useRouter();
  const params = useSearchParams();
  const { me } = useSession();
  const [busy, setBusy] = useState(false);
  const formCheck = useFormCheck();
  const [error, setError] = useState<string | null>(null);

  const go = (role: string, onboarded: boolean) => {
    if (role === "ADMIN" || role === "SUPER_ADMIN") return router.replace("/admin/");
    router.replace(onboarded ? "/scouts/home/" : "/scouts/trail/");
  };

  // Already signed in: skip the form.
  useEffect(() => {
    if (me) go(me.role, !!me.scout?.onboardedAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formCheck.check(e.currentTarget)) return;
    setError(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const u = await api<{ role: string }>("/api/auth/login", { body: { email: String(f.get("email") ?? ""), password: String(f.get("password") ?? "") } });
      const m = await api<{ scout: { onboardedAt: string | null } | null }>("/api/auth/me").catch(() => null);
      toast.success("You're signed in", { description: "Welcome back to the Scouts." });
      go(u.role, !!m?.scout?.onboardedAt);
    } catch (err) {
      const msg = err instanceof ApiError && err.status === 401 ? "That email and password don't match. Check the temporary password the team sent you." : guestMessage(err, "That didn't go through. Try again.");
      setError(msg);
      toast.error("Couldn't sign you in", { description: msg });
      setBusy(false);
    }
  }

  return (
    <section className="surface-paper grid min-h-[calc(100svh-76px)] place-items-center px-5 py-16">
      <div className="grid w-full max-w-md gap-8 rounded-3xl border border-paper-line bg-paper-0 p-8 shadow-xs">
        <div className="grid gap-4">
          <p className="t-meta text-crimson">{params.get("next") === "trail" ? "Sign in to continue" : "Scouts"}</p>
          <h1 className="t-display-m text-ink">Enter the <em className="font-normal italic text-crimson">trail.</em></h1>
          <p className="text-ink-muted">Use the email and temporary password the One X Destiny team sent you.</p>
        </div>
        <form onSubmit={onSubmit} onChange={formCheck.clear} noValidate className="grid gap-5">
          <div className="field"><label htmlFor="e-email">Email</label><input id="e-email" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label htmlFor="e-pw">Password</label><input id="e-pw" name="password" type="password" autoComplete="current-password" required /></div>
          {error ? <p role="alert" className="text-[0.9375rem] text-crimson-deep">{error}</p> : null}
          {formCheck.error ? <p role="alert" className="text-[0.8125rem] text-crimson">{formCheck.error}</p> : null}
          <button type="submit" disabled={busy} className="btn btn-crimson">{busy ? "Checking…" : "Sign in"}</button>
        </form>
        <p className="text-[0.875rem] text-ink-muted">
          Not a Scout yet? <Link href="/scouts/#apply" className="text-ink underline underline-offset-4">Apply here</Link>.
        </p>
      </div>
    </section>
  );
}
