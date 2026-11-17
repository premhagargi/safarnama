"use client";

import React, { useState, useEffect, useCallback, FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";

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

  // Step: "identify" (single email input) -> "otp" (verify 6-digit code) -> "welcome_name" (only for new signups without name)
  const [step, setStep] = useState<"identify" | "otp" | "welcome_name">("identify");
  const [mode, setMode] = useState<"otp" | "password">("otp");

  // Form Fields
  const [email, setEmail] = useState(defaultEmail);
  const [otpCode, setOtpCode] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [debugOtp, setDebugOtp] = useState<string | null>(null);

  // New User Onboarding Fields (Step 3)
  const [newName, setNewName] = useState(defaultName);
  const [newPhone, setNewPhone] = useState(defaultPhone);
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthUser | null>(null);

  // Password Login Fields
  const [passwordEmailOrPhone, setPasswordEmailOrPhone] = useState(defaultEmail);
  const [password, setPassword] = useState("");

  // States
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync defaults when modal opens
  useEffect(() => {
    if (isOpen) {
      if (defaultEmail && !email) setEmail(defaultEmail);
      if (defaultName && !newName) setNewName(defaultName);
      if (defaultPhone && !newPhone) setNewPhone(defaultPhone);
      setStep("identify");
      setMode("otp");
      setOtpCode("");
      setError(null);
    }
  }, [isOpen, defaultEmail, defaultName, defaultPhone, email, newName, newPhone]);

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

  const finalizeAuthentication = useCallback(
    (user: AuthUser) => {
      if (onSuccess) {
        onSuccess(user);
      }

      const redirectFromUrl =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("redirect")
          : null;
      const destination = redirectUrl || redirectFromUrl;
      if (destination) {
        router.push(destination);
        router.refresh();
      } else {
        router.refresh();
        onClose();
      }
    },
    [onSuccess, redirectUrl, router, onClose]
  );

  // 1. Send OTP (Clean MakeMyTrip single-input flow)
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
        body: { email: cleanEmail },
      });

      setChallengeToken(res.challengeToken);
      if (res.debugOtp) {
        setDebugOtp(res.debugOtp);
      }
      setStep("otp");
      toast.success("Verification Code Sent", { description: `A 6-digit code was sent to ${cleanEmail}` });
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "Failed to send verification code. Please try again.";
      setError(msg);
      toast.error("Failed to Send Code", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  // 2. Verify OTP
  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanOtp = otpCode.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      const msg = "Please enter the complete 6-digit verification code.";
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
        },
      });

      toast.success("Authenticated Successfully", { description: `Signed in as ${userRes.email}` });

      // If user has no proper name set (brand new sign-up), prompt for name
      const hasProperName = userRes.name && userRes.name !== userRes.email.split("@")[0];
      if (!hasProperName) {
        setAuthenticatedUser(userRes);
        setStep("welcome_name");
      } else {
        finalizeAuthentication(userRes);
      }
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "Invalid or expired verification code. Please try again.";
      setError(msg);
      toast.error("Verification Failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  // 3. Complete Profile Name (Only for new users)
  async function handleCompleteName(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim() || newName.trim().length < 2) {
      setError("Please enter your name (minimum 2 characters).");
      return;
    }

    setBusy(true);
    try {
      await api("/api/user/profile", {
        method: "PATCH",
        body: {
          name: newName.trim(),
          phone: newPhone.trim() || undefined,
        },
      });

      toast.success("Profile Updated", { description: `Welcome to the cohort, ${newName.trim()}!` });

      if (authenticatedUser) {
        finalizeAuthentication({
          ...authenticatedUser,
          name: newName.trim(),
          phone: newPhone.trim() || authenticatedUser.phone,
        });
      } else {
        onClose();
        router.refresh();
      }
    } catch {
      // Continue anyway if profile update fails
      if (authenticatedUser) finalizeAuthentication(authenticatedUser);
    } finally {
      setBusy(false);
    }
  }

  // 4. Password Login
  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const identifier = passwordEmailOrPhone.trim();
    if (!identifier) {
      setError("Please enter your email or phone number.");
      return;
    }
    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setBusy(true);
    try {
      const userRes = await api<AuthUser>("/api/auth/login", {
        body: { email: identifier, password: password.trim() },
      });

      toast.success("Signed In", { description: "Welcome back." });
      finalizeAuthentication(userRes);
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

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-[250] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      {/* Light Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={() => {
          if (!busy) onClose();
        }}
        aria-hidden="true"
      />

      {/* Clean White Modal Card — perfectly centered with my-auto so it never clips at the top */}
      <div className="relative my-auto w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-slate-900 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-visible:outline-none cursor-pointer"
          aria-label="Close dialog"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-2.5">
            <Logo tone="paper" size="sm" priority />
          </div>
          <span className="text-[0.625rem] font-bold tracking-[0.16em] uppercase text-brass">
            Private Member Access
          </span>

          <h2
            id="auth-modal-title"
            className="mt-2 text-xl font-bold tracking-tight text-slate-900"
          >
            {step === "welcome_name"
              ? "Welcome to The Club"
              : step === "otp"
              ? "Verify Your Email"
              : mode === "password"
              ? "Sign In With Password"
              : title || (tripName ? "Sign in to reserve your seat" : "Sign In or Register")}
          </h2>

          <p className="mt-1 text-xs sm:text-sm text-slate-500 leading-relaxed max-w-xs">
            {step === "welcome_name"
              ? "Let us know your name so we can personalize your journey documents."
              : step === "otp"
              ? `We sent a 6-digit code to ${email}`
              : mode === "password"
              ? "Enter your credentials to access your account."
              : subtitle || (tripName ? `Proceed with your reservation for ${tripName}.` : "Enter your email address to continue.")}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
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
          step === "identify" ? (
            /* STEP 1: Single Email Input (MakeMyTrip standard) */
            <form onSubmit={handleSendOtp} className="grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="auth-email" className="text-xs font-bold text-slate-700">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoFocus
                  placeholder="e.g. name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-xl bg-slate-900 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                {busy ? (
                  <>
                    <Spinner size={14} className="text-white" />
                    <span>Sending code…</span>
                  </>
                ) : (
                  <span>Continue →</span>
                )}
              </button>

              <div className="text-center pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMode("password");
                    setError(null);
                    setPasswordEmailOrPhone(email || defaultEmail);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                >
                  Sign in with password instead
                </button>
              </div>
            </form>
          ) : step === "otp" ? (
            /* STEP 2: 6-Digit OTP Verification */
            <form onSubmit={handleVerifyOtp} className="grid gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <p>
                  We sent a 6-digit code to <strong>{email}</strong>.
                </p>
                {debugOtp && (
                  <p className="mt-1 font-mono text-[0.6875rem] text-slate-500">
                    Test code: <strong className="text-slate-900">{debugOtp}</strong>
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="auth-code" className="text-xs font-bold text-slate-700">
                  Verification Code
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
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white text-center font-mono text-2xl tracking-[0.3em] font-bold text-slate-900 placeholder:text-slate-300 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-xl bg-slate-900 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                {busy ? (
                  <>
                    <Spinner size={14} className="text-white" />
                    <span>Verifying…</span>
                  </>
                ) : (
                  <span>Verify and Sign In →</span>
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setStep("identify");
                    setError(null);
                  }}
                  className="text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                >
                  Change email
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={busy}
                  className="font-bold text-slate-900 hover:underline cursor-pointer"
                >
                  Resend code
                </button>
              </div>
            </form>
          ) : (
            /* STEP 3: Only for New Users — Full Name */
            <form onSubmit={handleCompleteName} className="grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="auth-new-name" className="text-xs font-bold text-slate-700">
                  Your Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="auth-new-name"
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Prem Hagaragi"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="auth-new-phone" className="text-xs font-bold text-slate-700">
                  Mobile Number <span className="text-slate-400 font-normal">(Optional for updates)</span>
                </label>
                <input
                  id="auth-new-phone"
                  type="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-xl bg-slate-900 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                {busy ? (
                  <>
                    <Spinner size={14} className="text-white" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>Complete Setup & Enter →</span>
                )}
              </button>
            </form>
          )
        ) : (
          /* Mode: Password Login */
          <form onSubmit={handlePasswordLogin} className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="pwd-ident" className="text-xs font-bold text-slate-700">
                Email Address or Phone
              </label>
              <input
                id="pwd-ident"
                required
                autoFocus
                value={passwordEmailOrPhone}
                onChange={(e) => setPasswordEmailOrPhone(e.target.value)}
                placeholder="e.g. name@example.com or +91 98765 43210"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="pwd-val" className="text-xs font-bold text-slate-700">
                Password
              </label>
              <input
                id="pwd-val"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-xl bg-slate-900 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              {busy ? (
                <>
                  <Spinner size={14} className="text-white" />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign In →</span>
              )}
            </button>

            <div className="text-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMode("otp");
                  setStep("identify");
                  setError(null);
                  setEmail(passwordEmailOrPhone);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
              >
                Sign in with one-time verification code instead
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
