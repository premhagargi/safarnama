"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { ApiError, api } from "@/lib/client-api";
import { errorMessage } from "@/lib/admin/ui/errors";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Field, Input } from "@/components/admin/ui/Field";
import { focusFirstErrorIn } from "@/lib/admin/ui/focus-first-error";

export type TeamMember = { id: string; email: string; name: string | null; role: "ADMIN" | "SUPER_ADMIN" };

/** Read once: the outcome of a plain form post that came back from the server (see /api/admin/auth/login). */
function outcomeFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const outcome = new URLSearchParams(window.location.search).get("signin");
  if (outcome) window.history.replaceState(null, "", window.location.pathname);
  return outcome === "code"
    ? "Enter the 6-digit code from your authenticator app, then sign in again."
    : outcome === "badcode"
      ? "That code didn't match. Use the newest code in your app."
      : outcome === "failed"
    ? "That email and password don't match an admin account."
    : outcome === "missing"
      ? "Enter your email and password."
      : outcome === "busy"
        ? "Too many sign-in attempts. Wait a few minutes and try again."
        : null;
}

function signInError(err: unknown): string {
  if (err instanceof ApiError && err.code === "INVALID_CREDENTIALS") return "That email and password don't match an admin account.";
  return errorMessage(err, "Couldn't reach the sign-in service. Check your connection and try again.");
}

/**
 * The sign-in form itself, used by the sign-in page and by the "sign in again"
 * dialog that appears over a page when the session ends.
 */
export function LoginForm({
  initialEmail = "",
  readFormOutcome = false,
  submitLabel = "Sign in",
  onLoginSuccess,
}: {
  initialEmail?: string;
  /** Only the full sign-in page reads the result of a no-JavaScript form post. */
  readFormOutcome?: boolean;
  submitLabel?: string;
  onLoginSuccess: (member: TeamMember) => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => (readFormOutcome ? outcomeFromUrl() : null));
  const [missing, setMissing] = useState<{ email: boolean; password: boolean }>({ email: false, password: false });
  // Shown once the server says this login uses two-step sign-in.
  const [needsCode, setNeedsCode] = useState(() => !!error && /code/i.test(error));
  const [code, setCode] = useState("");
  const codeRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (needsCode) codeRef.current?.focus();
  }, [needsCode]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const nextMissing = { email: !email.trim(), password: !password };
    setMissing(nextMissing);
    if (nextMissing.email || nextMissing.password) {
      setError(null);
      focusFirstErrorIn(e);
      return;
    }
    if (needsCode && code.replace(/\D/g, "").length !== 6) {
      setError("Enter the 6 digits your authenticator app shows now.");
      codeRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const member = await api<TeamMember>("/api/admin/auth/login", { body: { email: email.trim(), password, ...(needsCode ? { code } : {}) } });
      onLoginSuccess(member);
    } catch (err) {
      if (err instanceof ApiError && err.code === "CODE_REQUIRED") {
        // Not a mistake: the next step. The field opens and takes focus; no red box.
        setNeedsCode(true);
        return;
      }
      if (err instanceof ApiError && err.code === "BAD_CODE") setCode("");
      setError(signInError(err));
      // Keep the email; clear nothing so a typo can be fixed in place.
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div aria-live="polite">{error && <Callout tone="danger">{error}</Callout>}</div>

      <form method="post" action="/api/admin/auth/login/" onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
        <Field label="Email" error={missing.email ? "Enter your work email." : null}>
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              data-autofocus={initialEmail ? undefined : true}
              onChange={(e) => {
                setEmail(e.target.value);
                if (missing.email) setMissing((m) => ({ ...m, email: false }));
              }}
            />
          )}
        </Field>
        <Field label="Password" error={missing.password ? "Enter your password." : null}>
          {(control) => (
            <div className="relative">
              <Input
                {...control}
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                data-autofocus={initialEmail ? true : undefined}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (missing.password) setMissing((m) => ({ ...m, password: false }));
                }}
                className="pr-10"
              />
              {/* Button's own classes set position: relative, so the wrapper does the placing. */}
              <span className="absolute inset-y-0 right-1 flex items-center">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={showPassword ? "eyeOff" : "eye"}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                />
              </span>
            </div>
          )}
        </Field>
        {needsCode ? (
          <Field label="6-digit code from your authenticator app">
            {(control) => (
              <Input
                {...control}
                ref={codeRef}
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
                className="tabular-nums tracking-[0.2em]"
              />
            )}
          </Field>
        ) : null}
        <Button type="submit" variant="primary" loading={busy} className="w-full">
          {submitLabel}
        </Button>
      </form>
    </>
  );
}

export function Login({ onLoginSuccess }: { onLoginSuccess: (member: TeamMember) => void }) {
  return (
    <div className="oxd-admin flex min-h-dvh items-center justify-center bg-crm-canvas p-4 font-[family-name:var(--font-sans)]">
      <main className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-7 shadow-[0_8px_32px_rgb(28_25_23/0.08)] sm:p-8">
        <div className="mb-6 text-center">
          <div className="mb-4 inline-flex">
            <Logo tone="paper" size="md" asLink={false} priority className="oxd-only-light" />
            <Logo tone="night" size="md" asLink={false} priority className="oxd-only-dark" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-stone-900">Operations sign in</h1>
          <p className="mt-1 text-[13px] text-stone-600">For the One X Destiny team. Your traveller account doesn&rsquo;t work here.</p>
        </div>
        <LoginForm
          readFormOutcome
          onLoginSuccess={(member) => {
            toast.success(`Signed in as ${member.name?.trim() || member.email}`);
            onLoginSuccess(member);
          }}
        />
      </main>
    </div>
  );
}
