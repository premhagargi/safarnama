"use client";

import React, { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { ApiError, api } from "@/lib/client-api";
import { toast } from "sonner";

interface CrmLoginProps {
  signedInEmail?: string;
  onLoginSuccess: () => void;
}

export function CrmLogin({ signedInEmail, onLoginSuccess }: CrmLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await api("/api/auth/login", {
        body: { email: email.trim(), password },
      });
      toast.success("Welcome Back", { description: "Session authenticated successfully." });
      onLoginSuccess();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "Invalid email or password."
          : err instanceof ApiError
          ? err.message
          : "Could not connect to the authentication server.";
      setError(msg);
      toast.error("Authentication Failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="oxd-admin min-h-screen flex items-center justify-center bg-slate-50 p-4 font-[family-name:var(--font-sans)]">
      <div className="w-full max-w-sm rounded-[var(--radius-modal)] border border-slate-200 bg-white p-7 sm:p-8 shadow-lg shadow-slate-200/50">
        {/* Brand Header */}
        <div className="mb-6 text-center">
          <div className="inline-flex items-center justify-center mb-3">
            <Logo tone="paper" size="md" asLink={false} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Operations CRM
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Sign in with your administrator credentials.
          </p>
        </div>

        {signedInEmail && (
          <div className="mb-4 rounded-[var(--radius-control)] bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            Account <strong>{signedInEmail}</strong> does not have administrator privileges.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-[var(--radius-control)] bg-red-50 border border-red-200 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="crm-email" className="text-xs font-medium text-slate-700 block">
              Admin email
            </label>
            <input
              id="crm-email"
              type="email"
              autoComplete="email"
              required
              placeholder="admin@onexdestiny.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-input)] border border-slate-200 bg-slate-50/50 px-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-brand-crimson focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="crm-password" className="text-xs font-medium text-slate-700 block">
              Password
            </label>
            <div className="relative">
              <input
                id="crm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-input)] border border-slate-200 bg-slate-50/50 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition-colors focus:border-brand-crimson focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <Icon name="eyeOff" size={16} strokeWidth={2} />
                ) : (
                  <Icon name="eye" size={16} strokeWidth={2} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-brand-crimson text-xs font-semibold text-white transition-colors hover:bg-brand-crimson-deep disabled:opacity-60 shadow-xs cursor-pointer"
          >
            {busy ? (
              <>
                <Spinner size={16} className="text-white" />
                <span>Verifying…</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
