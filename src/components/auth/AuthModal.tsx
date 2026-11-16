"use client";

import React, { useState, useEffect, useCallback, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";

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
        router.refresh();
      } else {
        router.refresh();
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
      const msg = "Please enter a valid email address.";
      setError(msg);
      toast.error("Invalid Email", { description: msg });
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
      toast.success("Verification Code Sent", { description: `A 6-digit code was sent to ${cleanEmail}` });
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "Failed to send verification code. Please try again.";
      setError(msg);
      toast.error("Failed to Send Code", { description: msg });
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
      const msg = "Please enter the 6-digit verification code sent to your email.";
      setError(msg);
      toast.error("Invalid Code", { description: msg });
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

      toast.success("Authentication Verified", { description: "You are signed in." });
      handleSuccessfulAuth(userRes);
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "Invalid or expired verification code. Please try again.";
      setError(msg);
      toast.error("Verification Failed", { description: msg });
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
      const msg = "Please enter your email or phone number and password.";
      setError(msg);
      toast.error("Missing Credentials", { description: msg });
      return;
    }

    setBusy(true);
    try {
      const userRes = await api<AuthUser>("/api/auth/login", {
        body: { email: identifier, password: password.trim() },
      });

      toast.success("Authentication Verified", { description: "Signed in successfully." });
      handleSuccessfulAuth(userRes);
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "Invalid email, phone number, or password."
          : err instanceof ApiError
          ? err.message
          : "Authentication failed. Please check your credentials.";
      setError(msg);
      toast.error("Sign In Failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  if (!isOpen) return null;

  const modalTitle = title || (tripName ? "Sign in to reserve your seat" : "Sign In");
  const modalSubtitle =
    subtitle ||
    (tripName
      ? `Please sign in to proceed with your booking for ${tripName}.`
      : "Enter your email to receive a verification code, or sign in with your password.");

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
      <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-7 text-slate-900 shadow-xl transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          aria-label="Close dialog"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Header */}
        <div className="mb-5 pr-6">
          <h2
            id="auth-modal-title"
            className="text-lg sm:text-xl font-bold tracking-tight text-slate-900"
          >
            {modalTitle}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {mode === "otp" && otpStep === "verify"
              ? `We sent a 6-digit verification code to ${email}.`
              : modalSubtitle}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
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
            <form onSubmit={handleSendOtp} className="grid gap-3.5">
              <div className="grid gap-1">
                <label htmlFor="auth-email" className="text-xs font-medium text-slate-700">
                  Email address <span className="text-red-500">*</span>
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoFocus
                  placeholder="e.g. name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="grid gap-1">
                <label htmlFor="auth-name" className="text-xs font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="e.g. Vikramaditya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="grid gap-1">
                <label htmlFor="auth-phone" className="text-xs font-medium text-slate-700">
                  Mobile number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              {/* WhatsApp updates consent */}
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>Receive booking updates on WhatsApp</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="mt-1 h-10 w-full rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Spinner size={14} className="text-white" />
                    <span>Sending code…</span>
                  </>
                ) : (
                  <span>Send verification code</span>
                )}
              </button>

              <div className="text-center pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMode("password");
                    setError(null);
                    setPasswordEmailOrPhone(email || defaultEmail);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2"
                >
                  Sign in with password instead
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="grid gap-3.5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <p>
                  A 6-digit verification code was sent to <strong>{email}</strong>.
                </p>
                {debugOtp && (
                  <p className="mt-1.5 font-mono text-[0.6875rem] text-slate-500">
                    Test code: <strong className="text-slate-900">{debugOtp}</strong>
                  </p>
                )}
              </div>

              <div className="grid gap-1">
                <label htmlFor="auth-code" className="text-xs font-medium text-slate-700">
                  Verification code <span className="text-red-500">*</span>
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
                  className="h-11 w-full rounded-md border border-slate-300 bg-white text-center font-mono text-xl tracking-[0.25em] text-slate-900 placeholder:text-slate-300 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="mt-1 h-10 w-full rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Spinner size={14} className="text-white" />
                    <span>Verifying…</span>
                  </>
                ) : (
                  <span>Verify and continue</span>
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep("send");
                    setError(null);
                  }}
                  className="text-slate-500 hover:text-slate-900 underline underline-offset-2"
                >
                  Change email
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
          <form onSubmit={handlePasswordLogin} className="grid gap-3.5">
            <div className="grid gap-1">
              <label htmlFor="pwd-ident" className="text-xs font-medium text-slate-700">
                Email or phone number <span className="text-red-500">*</span>
              </label>
              <input
                id="pwd-ident"
                required
                autoFocus
                value={passwordEmailOrPhone}
                onChange={(e) => setPasswordEmailOrPhone(e.target.value)}
                placeholder="e.g. vikram@onexdestiny.com or +91 98765 43210"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div className="grid gap-1">
              <label htmlFor="pwd-val" className="text-xs font-medium text-slate-700">
                Password <span className="text-red-500">*</span>
              </label>
              <input
                id="pwd-val"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-1 h-10 w-full rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Spinner size={14} className="text-white" />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>

            <div className="text-center pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMode("otp");
                  setError(null);
                  setEmail(passwordEmailOrPhone);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2"
              >
                Sign in with email verification code instead
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
