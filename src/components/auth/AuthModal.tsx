"use client";

import React, { useState, useEffect, useCallback, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: string;
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: AuthUser) => void;
  title?: string;
  subtitle?: string;
  tripName?: string;
  redirectUrl?: string;
  defaultEmail?: string;
  defaultName?: string;
  defaultPhone?: string;
}

export function AuthModal({
  isOpen,
  onClose,
  onSuccess,
  title,
  subtitle,
  tripName,
  redirectUrl,
  defaultEmail = "",
  defaultName = "",
  defaultPhone = "",
}: AuthModalProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Mode: "otp" (email verification code) or "password"
  const [mode, setMode] = useState<"otp" | "password">("otp");
  const [otpStep, setOtpStep] = useState<"send" | "verify">("send");

  // Form Fields
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [otpCode, setOtpCode] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [debugOtp, setDebugOtp] = useState<string | null>(null);

  // Password Login Fields
  const [passwordEmailOrPhone, setPasswordEmailOrPhone] = useState(defaultEmail);
  const [password, setPassword] = useState("");

  // States
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync defaults when modal opens
  useEffect(() => {
    if (isOpen) {
      if (defaultEmail && !email) setEmail(defaultEmail);
      if (defaultName && !name) setName(defaultName);
      if (defaultPhone && !phone) setPhone(defaultPhone);
      setError(null);
    }
  }, [isOpen, defaultEmail, defaultName, defaultPhone, email, name, phone]);

  // Handle ESC key to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, busy, onClose]);

  const handleSuccessfulAuth = useCallback(
    (authenticatedUser: AuthUser) => {
      if (onSuccess) {
        onSuccess(authenticatedUser);
      }

      const destination = redirectUrl || searchParams?.get("redirect");
      if (destination) {
        router.push(destination);
      } else {
        onClose();
      }
    },
    [onSuccess, redirectUrl, searchParams, router, onClose]
  );

  // Send OTP
  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      const res = await api<{ challengeToken: string; debugOtp?: string }>("/api/auth/otp/send", {
        body: {
          email: cleanEmail,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
          whatsappConsent,
        },
      });

      setChallengeToken(res.challengeToken);
      if (res.debugOtp) {
        setDebugOtp(res.debugOtp);
      }
      setOtpStep("verify");
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Failed to send verification code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Verify OTP
  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanOtp = otpCode.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      setError("Please enter the 6-digit verification code sent to your email.");
      return;
    }

    setBusy(true);
    try {
      const userRes = await api<AuthUser>("/api/auth/otp/verify", {
        body: {
          email: email.trim().toLowerCase(),
          otp: cleanOtp,
          challengeToken,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
        },
      });

      handleSuccessfulAuth(userRes);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Invalid or expired verification code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Password Login
  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const identifier = passwordEmailOrPhone.trim();
    if (!identifier || !password.trim()) {
      setError("Please enter your email or phone number and password.");
      return;
    }

    setBusy(true);
    try {
      const userRes = await api<AuthUser>("/api/auth/login", {
        body: { email: identifier, password: password.trim() },
      });

      handleSuccessfulAuth(userRes);
    } catch (err: unknown) {
      setError(
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "Invalid email, phone number, or password."
          : err instanceof ApiError
          ? err.message
          : "Authentication failed. Please check your credentials."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!isOpen) return null;

  const modalTitle =
    title ||
    (tripName ? `Sign in to reserve your seat` : "Sign In");

  const modalSubtitle =
    subtitle ||
    (tripName
      ? `Fast verification to secure your place on ${tripName}.`
      : "Enter your email to receive a verification code or sign in with your password.");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Light Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={() => {
          if (!busy) onClose();
        }}
        aria-hidden="true"
      />

      {/* Clean White Modal Card */}
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-slate-900 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          aria-label="Close dialog"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Header */}
        <div className="mb-6 pr-6">
          <p className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-slate-500">
            Account Verification
          </p>
          <h2
            id="auth-modal-title"
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1"
          >
            {modalTitle}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {mode === "otp" && otpStep === "verify"
              ? `We sent a 6-digit verification code to ${email}.`
              : modalSubtitle}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
            <svg className="h-4 w-4 shrink-0 text-red-500 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {/* Mode: OTP */}
        {mode === "otp" ? (
          otpStep === "send" ? (
            <form onSubmit={handleSendOtp} className="grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="auth-email" className="text-xs font-semibold text-slate-700">
                  Your Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoFocus
                  placeholder="e.g. yourname@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                />
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="auth-name" className="text-xs font-semibold text-slate-700">
                  Your Full Name (Traveller 1)
                </label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="e.g. Vikramaditya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                />
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="auth-phone" className="text-xs font-semibold text-slate-700">
                  Mobile Phone (with country code)
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                />
              </div>

              {/* WhatsApp updates consent */}
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-600 select-none pt-1">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-800"
                />
                <span>
                  Send me trip updates on WhatsApp.{" "}
                  <span className="text-slate-400">(optional)</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="mt-2 h-11 w-full rounded-xl bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Spinner size={16} className="text-white" />
                    <span>Sending code…</span>
                  </>
                ) : (
                  <span>Send verification code →</span>
                )}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("password");
                    setError(null);
                    setPasswordEmailOrPhone(email || defaultEmail);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-4"
                >
                  Or sign in with password
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="grid gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                <p>
                  A 6-digit verification code has been dispatched to <strong>{email}</strong>.
                </p>
                {debugOtp && (
                  <p className="mt-1.5 font-mono text-[0.6875rem] text-slate-500">
                    Test Mode Code: <strong className="text-slate-900">{debugOtp}</strong>
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="auth-code" className="text-xs font-semibold text-slate-700">
                  Enter 6-Digit Code <span className="text-red-500">*</span>
                </label>
                <input
                  id="auth-code"
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="h-13 w-full rounded-xl border border-slate-300 bg-white text-center font-mono text-2xl tracking-[0.35em] text-slate-900 placeholder:text-slate-300 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="mt-2 h-11 w-full rounded-xl bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Spinner size={16} className="text-white" />
                    <span>Verifying…</span>
                  </>
                ) : (
                  <span>Verify & Proceed to Reservation →</span>
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep("send");
                    setError(null);
                  }}
                  className="text-slate-500 hover:text-slate-900 underline underline-offset-4"
                >
                  ← Edit details
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={busy}
                  className="font-medium text-slate-900 hover:underline"
                >
                  Resend code
                </button>
              </div>
            </form>
          )
        ) : (
          /* Mode: Password */
          <form onSubmit={handlePasswordLogin} className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="pwd-ident" className="text-xs font-semibold text-slate-700">
                Email or Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                id="pwd-ident"
                required
                autoFocus
                value={passwordEmailOrPhone}
                onChange={(e) => setPasswordEmailOrPhone(e.target.value)}
                placeholder="e.g. vikram@onexdestiny.com or +91 98765 43210"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
              />
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="pwd-val" className="text-xs font-semibold text-slate-700">
                Password <span className="text-red-500">*</span>
              </label>
              <input
                id="pwd-val"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-2 h-11 w-full rounded-xl bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Spinner size={16} className="text-white" />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign In & Continue →</span>
              )}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode("otp");
                  setError(null);
                  setEmail(passwordEmailOrPhone);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-4"
              >
                ← Back to fast email verification code
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
