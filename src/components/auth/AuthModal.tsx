"use client";

import React, { useState, useEffect, useCallback, useRef, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, guestMessage } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { refreshSession } from "@/lib/scout-session";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: string;
}

export interface AuthFormProps {
  onSuccess?: (user: AuthUser) => void;
  onClose?: () => void;
  onBusyChange?: (busy: boolean) => void;
  /** Used to reset transient form state when a containing modal re-opens */
  resetKey?: boolean;
  title?: string;
  subtitle?: string;
  tripName?: string;
  redirectUrl?: string;
  defaultEmail?: string;
  defaultName?: string;
  defaultPhone?: string;
  /** Leave the logo out where the page around the form already shows it. */
  hideLogo?: boolean;
}

export interface AuthModalProps extends Omit<AuthFormProps, "onBusyChange" | "resetKey"> {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthForm({
  onClose,
  onSuccess,
  onBusyChange,
  resetKey,
  title,
  subtitle,
  tripName,
  redirectUrl,
  defaultEmail = "",
  defaultName = "",
  defaultPhone = "",
  hideLogo = false,
}: AuthFormProps) {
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
  const [resendSeconds, setResendSeconds] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const verifyingRef = useRef(false);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendSeconds]);

  // On the code step, move focus to the title rather than the first code box,
  // so the phone keyboard doesn't jump up on its own. Screen readers still hear
  // the new step, and Tab goes straight to the first box.
  useEffect(() => {
    if (step !== "otp") return;
    const id = requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [step]);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  // Reset transient state only when modal re-opens; sync defaults without resetting form step on typing
  useEffect(() => {
    if (resetKey) {
      setStep("identify");
      setMode("otp");
      setOtpCode("");
      setResendSeconds(0);
      setShowPassword(false);
      setError(null);
    }
  }, [resetKey]);

  useEffect(() => {
    if (defaultEmail) setEmail((prev) => prev || defaultEmail);
    if (defaultName) setNewName((prev) => prev || defaultName);
    if (defaultPhone) setNewPhone((prev) => prev || defaultPhone);
  }, [defaultEmail, defaultName, defaultPhone]);

  const finalizeAuthentication = useCallback(
    (user: AuthUser) => {
      // Every sign-in updates the site-wide session, so the header and any
      // open form (like the booking page) switch to signed in straight away.
      void refreshSession(true);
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
        onClose?.();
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
      setError(cleanEmail ? "That email doesn't look complete. Check it, for example name@gmail.com." : "Enter your email address to get a sign-in code.");
      document.getElementById("auth-email")?.focus();
      return;
    }
    const resending = step === "otp";

    setBusy(true);
    try {
      const res = await api<{ challengeToken: string; debugOtp?: string }>("/api/auth/otp/send", {
        body: { email: cleanEmail },
        timeoutMs: 30_000,
      });

      setChallengeToken(res.challengeToken);
      if (res.debugOtp) {
        setDebugOtp(res.debugOtp);
      }
      setOtpCode("");
      setResendSeconds(30);
      setStep("otp");
      toast.success(resending ? "New code sent" : "Code sent", { description: `Check ${cleanEmail}. It works for 10 minutes.` });
    } catch (err: unknown) {
      const msg = guestMessage(err, "We couldn't send the code. Check your connection and try again.");
      setError(msg);
      toast.error("Couldn't send the code", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  // 2. Verify OTP (shared by form submit & 6th-digit auto-submit)
  const submitOtpCode = useCallback(
    async (rawCode: string) => {
      const cleanOtp = rawCode.replace(/\D/g, "").slice(0, 6);
      if (cleanOtp.length < 6) {
        setError("Enter all 6 digits from the email.");
        otpRefs.current[Math.min(5, cleanOtp.length)]?.focus();
        return;
      }
      if (verifyingRef.current) return;
      verifyingRef.current = true;
      setError(null);
      setBusy(true);
      try {
        // Signing in can wait on a cold server and the database, so give it longer
        // than the default before giving up.
        const userRes = await api<AuthUser>("/api/auth/otp/verify", {
          body: {
            email: email.trim().toLowerCase(),
            otp: cleanOtp,
            challengeToken,
          },
          timeoutMs: 30_000,
        });

        toast.success("You're signed in", { description: userRes.email });

        const hasProperName = userRes.name && userRes.name !== userRes.email.split("@")[0];
        if (!hasProperName) {
          setAuthenticatedUser(userRes);
          setStep("welcome_name");
        } else {
          finalizeAuthentication(userRes);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof ApiError && err.code === "TIMEOUT"
            ? "Signing in is taking longer than usual. Press Verify to try the same code again."
            : guestMessage(err, "Invalid or expired verification code. Please try again.");
        // Shown under the code boxes; a toast as well would say it twice.
        setError(msg);
      } finally {
        verifyingRef.current = false;
        setBusy(false);
      }
    },
    [email, challengeToken, finalizeAuthentication]
  );

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    await submitOtpCode(otpCode);
  }

  // 3. Complete Profile Name (Only for new users)
  async function handleCompleteName(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim() || newName.trim().length < 2) {
      setError("Enter your full name, at least two letters.");
      document.getElementById("auth-new-name")?.focus();
      return;
    }
    setError(null);

    setBusy(true);
    try {
      await api("/api/user/profile", {
        method: "PATCH",
        body: {
          name: newName.trim(),
          phone: newPhone.trim() || undefined,
        },
      });

      toast.success(`Welcome, ${newName.trim().split(/\s+/)[0]}`, { description: "Your name is saved to your account." });

      if (authenticatedUser) {
        finalizeAuthentication({
          ...authenticatedUser,
          name: newName.trim(),
          phone: newPhone.trim() || authenticatedUser.phone,
        });
      } else {
        void refreshSession(true);
        onClose?.();
        router.refresh();
      }
    } catch {
      // They're signed in either way; say the name didn't stick so it can be added later.
      toast.warning("You're signed in, but your name didn't save", { description: "Add it any time in Account, Personal information." });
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
      setError("Enter your email or phone number.");
      document.getElementById("pwd-ident")?.focus();
      return;
    }
    if (!password.trim()) {
      setError("Enter your password.");
      document.getElementById("pwd-val")?.focus();
      return;
    }

    setBusy(true);
    try {
      const userRes = await api<AuthUser>("/api/auth/login", {
        body: { email: identifier, password: password.trim() },
      });

      toast.success("You're signed in", { description: "Welcome back." });
      finalizeAuthentication(userRes);
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "That email or phone and password don't match. Check both, or sign in with a code instead."
          : guestMessage(err, "We couldn't sign you in. Check your connection and try again.");
      setError(msg);
      toast.error("Couldn't sign you in", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Brand Header */}
      <div className="flex flex-col items-center text-center mb-6">
        {!hideLogo && (
          <div className="mb-3">
            <Logo tone="paper" size="sm" priority />
          </div>
        )}

        <h2
          id="auth-modal-title"
          ref={titleRef}
          tabIndex={-1}
          className="t-title-l text-ink outline-none"
        >
          {step === "welcome_name"
            ? "Welcome to The Club"
            : step === "otp"
            ? "Check your email"
            : mode === "password"
            ? "Sign in with your password"
            : title || (tripName ? "Sign in to reserve your seat" : "Sign in or create an account")}
        </h2>

        <p className="mt-1 t-body-sm text-ink-muted max-w-xs">
          {step === "welcome_name"
            ? "Your name goes on your tickets and trip documents."
            : step === "otp"
            ? "Enter the 6-digit code we sent to"
            : mode === "password"
            ? "Use the email or phone on your account."
            : subtitle || (tripName ? `Then carry on booking ${tripName}.` : "We'll email you a 6-digit code. No password needed.")}
        </p>
        {step === "otp" && mode === "otp" && (
          <p className="mt-1 flex max-w-full items-center justify-center gap-2 t-body-sm">
            <strong className="min-w-0 truncate font-semibold text-ink">{email}</strong>
            <button
              type="button"
              onClick={() => {
                setStep("identify");
                setOtpCode("");
                setError(null);
              }}
              disabled={busy}
              className="shrink-0 rounded-full px-1 font-semibold text-crimson underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:text-ink-muted cursor-pointer disabled:cursor-default"
            >
              Change
            </button>
          </p>
        )}
      </div>

      {/* Error Alert */}
      {error && !(mode === "otp" && step === "otp") && (
        <div role="alert" id="auth-form-error" className="mb-4 rounded-2xl border border-crimson/30 bg-crimson/5 p-3 t-body-sm text-crimson-deep flex items-start gap-2">
          <Icon name="alert" size={16} strokeWidth={2} className="shrink-0 text-crimson mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Mode: OTP */}
      {mode === "otp" ? (
        step === "identify" ? (
          /* STEP 1: Single Email Input */
          <form onSubmit={handleSendOtp} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="auth-email" className="t-body-sm font-semibold text-ink-soft">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "auth-form-error" : undefined}
                placeholder="e.g. name@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? (
                <>
                  <Spinner size={14} className="text-ivory" />
                  <span>Sending code…</span>
                </>
              ) : (
                <span>Email me a code</span>
              )}
            </button>

            <div className="text-center pt-3 border-t border-paper-line">
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                  setPasswordEmailOrPhone(email || defaultEmail);
                }}
                className="t-body-sm text-ink-muted hover:text-ink underline underline-offset-2 cursor-pointer"
              >
                Sign in with password instead
              </button>
            </div>
          </form>
        ) : step === "otp" ? (
          /* STEP 2: 6-Digit OTP Verification */
          <form onSubmit={handleVerifyOtp} className="grid gap-5" noValidate>
            {debugOtp && (
              <p className="text-center t-meta text-ink-muted">
                Test code: <strong className="tnum text-ink">{debugOtp}</strong>
              </p>
            )}

            <div className="grid gap-2">
              <label htmlFor="auth-code-0" className="sr-only">
                6-digit code
              </label>
              <div
                className="flex items-center justify-center gap-2 sm:gap-2.5"
                role="group"
                aria-label="6-digit code"
                aria-describedby="auth-code-status"
              >
                {Array.from({ length: 6 }).map((_, idx) => {
                  const digit = otpCode[idx] ?? "";
                  return (
                    <input
                      key={idx}
                      id={`auth-code-${idx}`}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={idx === 0 ? 6 : 1}
                      aria-label={`Digit ${idx + 1} of 6`}
                      value={digit}
                      disabled={busy}
                      onFocus={(e) => e.currentTarget.select()}
                      onPaste={(e) => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                        if (!pasted) return;
                        setOtpCode(pasted);
                        const nextFocus = Math.min(5, pasted.length - 1);
                        otpRefs.current[nextFocus]?.focus();
                        if (pasted.length === 6) void submitOtpCode(pasted);
                      }}
                      onChange={(e) => {
                        if (error) setError(null);
                        const cleaned = e.target.value.replace(/\D/g, "");
                        if (cleaned.length > 1) {
                          const merged = cleaned.slice(0, 6);
                          setOtpCode(merged);
                          otpRefs.current[Math.min(5, merged.length - 1)]?.focus();
                          if (merged.length === 6) void submitOtpCode(merged);
                          return;
                        }
                        const chars = Array.from({ length: 6 }, (_, i) => otpCode[i] ?? "");
                        chars[idx] = cleaned;
                        const nextCode = chars.join("").slice(0, 6);
                        setOtpCode(nextCode);
                        if (cleaned && idx < 5) {
                          otpRefs.current[idx + 1]?.focus();
                        }
                        if (nextCode.length === 6 && chars.every((c) => c.length === 1)) {
                          void submitOtpCode(nextCode);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Backspace" && !digit && idx > 0) {
                          e.preventDefault();
                          const chars = Array.from({ length: 6 }, (_, i) => otpCode[i] ?? "");
                          chars[idx - 1] = "";
                          setOtpCode(chars.join(""));
                          otpRefs.current[idx - 1]?.focus();
                        } else if (e.key === "ArrowLeft" && idx > 0) {
                          e.preventDefault();
                          otpRefs.current[idx - 1]?.focus();
                        } else if (e.key === "ArrowRight" && idx < 5) {
                          e.preventDefault();
                          otpRefs.current[idx + 1]?.focus();
                        }
                      }}
                      aria-invalid={error ? true : undefined}
                      className={`h-14 w-11 sm:w-12 rounded-xl border bg-paper-0 text-center tnum text-2xl font-semibold text-ink caret-crimson outline-none selection:bg-transparent selection:text-ink transition-[border-color,box-shadow] duration-150 focus:border-ink focus:ring-4 focus:ring-ink/10 disabled:opacity-60 ${
                        error ? "border-crimson" : digit ? "border-ink/70" : "border-paper-line"
                      }`}
                    />
                  );
                })}
              </div>
              <p
                id="auth-code-status"
                role={error ? "alert" : undefined}
                aria-live="polite"
                className={`min-h-10 text-center t-body-sm ${error ? "text-crimson-deep" : "text-ink-muted"}`}
              >
                {error ?? "The code works for 10 minutes. Not in your inbox? Check spam."}
              </p>
            </div>

            <button
              type="submit"
              disabled={busy || otpCode.length < 6}
              className="h-11 w-full rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? (
                <>
                  <Spinner size={14} className="text-ivory" />
                  <span>Checking code…</span>
                </>
              ) : (
                <span>Verify and sign in</span>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 t-body-sm text-ink-muted">
              <span>Didn&rsquo;t get a code?</span>
              <button
                type="button"
                onClick={(e) => {
                  if (resendSeconds > 0 || busy) return;
                  void handleSendOtp(e as unknown as FormEvent);
                }}
                disabled={busy || resendSeconds > 0}
                className="min-w-[7.5rem] rounded-full px-1 text-left font-semibold text-crimson underline-offset-2 hover:text-crimson-deep hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:text-ink-muted disabled:no-underline cursor-pointer disabled:cursor-default tnum"
              >
                {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : "Resend code"}
              </button>
            </div>
          </form>
        ) : (
          /* STEP 3: Only for New Users — Full Name */
          <form onSubmit={handleCompleteName} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="auth-new-name" className="t-body-sm font-semibold text-ink-soft">
                Your full name
              </label>
              <input
                id="auth-new-name"
                type="text"
                autoComplete="name"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "auth-form-error" : undefined}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
              />
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="auth-new-phone" className="t-body-sm font-semibold text-ink-soft">
                Mobile number <span className="text-ink-muted font-normal">(optional, for trip updates)</span>
              </label>
              <input
                id="auth-new-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? (
                <>
                  <Spinner size={14} className="text-ivory" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>Save and continue</span>
              )}
            </button>
          </form>
        )
      ) : (
        /* Mode: Password Login */
        <form onSubmit={handlePasswordLogin} noValidate className="grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="pwd-ident" className="t-body-sm font-semibold text-ink-soft">
              Email or phone
            </label>
            <input
              id="pwd-ident"
              autoComplete="username"
              value={passwordEmailOrPhone}
              onChange={(e) => setPasswordEmailOrPhone(e.target.value)}
              placeholder="e.g. name@example.com or +91 98765 43210"
              className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor="pwd-val" className="t-body-sm font-semibold text-ink-soft">
              Password
            </label>
            <div className="relative">
              <input
                id="pwd-val"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 pl-4.5 pr-16 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 t-meta text-ink-muted hover:text-ink cursor-pointer"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {busy ? (
              <>
                <Spinner size={14} className="text-ivory" />
                <span>Signing in…</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>

          <div className="text-center pt-3 border-t border-paper-line">
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setStep("identify");
                setError(null);
                setEmail(passwordEmailOrPhone);
              }}
              className="t-body-sm text-ink-muted hover:text-ink underline underline-offset-2 cursor-pointer"
            >
              Sign in with an email code instead
            </button>
          </div>
        </form>
      )}
    </>
  );
}

export function AuthModal({ isOpen, onClose, ...rest }: AuthModalProps) {
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      labelledBy="auth-modal-title"
      busy={busy}
    >
      <AuthForm
        {...rest}
        onClose={onClose}
        onBusyChange={setBusy}
        resetKey={isOpen}
      />
    </Modal>
  );
}
