"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { ApiError, api } from "@/lib/client-api";
import { errorMessage } from "@/lib/admin/ui/errors";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Field, Input } from "@/components/admin/ui/Field";

export function Login({ signedInEmail, onLoginSuccess }: { signedInEmail?: string; onLoginSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", { body: { email: email.trim(), password } });
      toast.success("Signed in");
      onLoginSuccess();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "That email and password don't match an admin account."
          : errorMessage(err, "Couldn't reach the sign-in service.")
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="oxd-admin flex min-h-dvh items-center justify-center bg-[#f6f5f3] p-4 font-[family-name:var(--font-sans)]">
      <main className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-7 shadow-[0_8px_32px_rgb(28_25_23/0.08)] sm:p-8">
        <div className="mb-6 text-center">
          <div className="mb-4 inline-flex">
            <Logo tone="paper" size="md" asLink={false} />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-stone-900">Operations sign in</h1>
          <p className="mt-1 text-[13px] text-stone-500">Use your administrator account.</p>
        </div>

        <div className="space-y-3" aria-live="polite">
          {signedInEmail && (
            <Callout tone="warning">
              <strong>{signedInEmail}</strong> doesn&rsquo;t have admin access. Sign in with an admin account.
            </Callout>
          )}
          {error && <Callout tone="danger">{error}</Callout>}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <Field label="Email">
            {(control) => (
              <Input
                {...control}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </Field>
          <Field label="Password">
            {(control) => (
              <div className="relative">
                <Input
                  {...control}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
          <Button type="submit" variant="primary" loading={busy} className="w-full">
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </main>
    </div>
  );
}
