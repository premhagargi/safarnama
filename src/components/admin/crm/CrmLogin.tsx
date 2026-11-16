"use client";

import React, { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Spinner } from "@/components/ui/Spinner";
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
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-lg shadow-slate-200/50">
        {/* Brand Header */}
        <div className="mb-6 text-center">
          <div className="inline-flex items-center justify-center mb-3">
            <Logo tone="paper" size="md" asLink={false} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Admin Panel
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter administrator credentials to access operations.
          </p>
        </div>

        {signedInEmail && (
          <div className="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            Account <strong>{signedInEmail}</strong> does not have administrator privileges.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="crm-email" className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Admin Email
            </label>
            <input
              id="crm-email"
              type="email"
              autoComplete="email"
              required
              placeholder="admin@onexdestiny.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-600 focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="crm-password" className="text-xs font-semibold uppercase tracking-wider text-slate-600">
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 text-xs font-semibold uppercase tracking-wider text-white transition-all hover:bg-indigo-700 disabled:opacity-60 shadow-xs"
          >
            {busy ? (
              <>
                <Spinner size={16} className="text-white" />
                <span>Verifying…</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
