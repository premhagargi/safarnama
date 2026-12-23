"use client";
/**
 * Shown in place of a booking's passports page until the right account is signed in.
 * The emailed link says which booking; signing in proves who is uploading.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthModal";
import { api } from "@/lib/client-api";

export function DocumentsGate({ mode, accountHint, tripName }: { mode: "signin" | "other"; accountHint: string; tripName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const switchAccount = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api("/api/auth/logout", { method: "POST" });
      router.refresh();
    } catch {
      setProblem("We couldn't sign you out. Try again.");
      setBusy(false);
    }
  };

  if (mode === "other") {
    return (
      <div className="grid justify-items-start gap-5">
        <h1 className="t-display-m text-ink">This booking is in another account</h1>
        <p className="measure text-ink-soft">
          Passports for {tripName} open only in the account that made the booking, <span className="font-semibold text-ink">{accountHint}</span>. Sign in with that account to carry on.
        </p>
        <div className="grid gap-2">
          <button type="button" onClick={switchAccount} disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-56">
            {busy ? "Signing out…" : "Sign in with that account"}
          </button>
          <p role={problem ? "alert" : undefined} className="min-h-5 text-sm text-crimson">
            {problem}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <h1 className="t-display-m text-ink">Sign in to add passports</h1>
        <p className="measure text-ink-soft">
          To keep passports safe, this page opens only for the account that booked {tripName}: <span className="font-semibold text-ink">{accountHint}</span>. We&rsquo;ll email you a code.
        </p>
      </div>
      <div className="rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6">
        <AuthForm title="Sign in" subtitle="Use the email you booked with." onSuccess={() => router.refresh()} />
      </div>
    </div>
  );
}
