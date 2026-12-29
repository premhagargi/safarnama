"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Anton } from "next/font/google";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { api, ApiError, guestMessage } from "@/lib/client-api";
import { refreshSession } from "@/lib/scout-session";
import { CodeField } from "./CodeField";
import { SignInScene } from "./SignInScene";
import { SmoothHeight } from "./SmoothHeight";
import { cleanEmail, codeIn, countdown, inboxFor, inMinutes, isEmail } from "./email-help";
import s from "./sign-in.module.css";

// Only for the one line at the top of the sign-in, so pages don't load it ahead.
const anton = Anton({ weight: "400", subsets: ["latin"], display: "swap", preload: false });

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
  /** With the photos and the drawing. Without, only the form, for pages that say the rest themselves. */
  scene?: boolean;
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

export interface AuthModalProps extends Omit<AuthFormProps, "onBusyChange" | "scene"> {
  isOpen: boolean;
  onClose: () => void;
}

const RESEND_AFTER = 30_000;
const LOOK_IN_SPAM_AFTER = 20_000;
const GOOD_FOR = 10 * 60_000;
/** The boxes turn green one after another, then stay a moment so it sinks in. */
const SEEN_MS = 950;

type Step = "email" | "code" | "right" | "name" | "password";
/** again: the same code may still work. retype: that code is wrong. renew: only a new code will do. */
interface Trouble {
  text: string;
  next?: "again" | "retype" | "renew";
}

const hasMouse = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const never = () => () => {};
/** A phone has no quick paste key, so it gets a button. A computer has Ctrl+V. */
const canPaste = () => !hasMouse() && typeof navigator.clipboard?.readText === "function";

/** The time now, kept right while it's being shown. */
function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [on]);
  return now;
}

function codeTrouble(err: unknown): Trouble {
  const code = err instanceof ApiError ? err.code : undefined;
  if (code === "OTP_INVALID") return { text: "That code isn’t right. Please check it again.", next: "retype" };
  if (code === "OTP_EXPIRED") return { text: "That code no longer works. Get a new one and use that.", next: "renew" };
  if (code === "TIMEOUT") return { text: "Signing in is taking longer than usual. Try the same code again.", next: "again" };
  return { text: inMinutes(guestMessage(err, "We couldn’t check the code. Try again.")), next: "again" };
}

export function AuthForm({
  onClose,
  onSuccess,
  onBusyChange,
  scene = false,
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
  const [step, setStep] = useState<Step>("email");
  // The first step has nowhere to slide in from.
  const [from, setFrom] = useState<"none" | "left" | "right">("none");
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [typing, setTyping] = useState(false);

  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? defaultEmail;
  const [sent, setSent] = useState<{ email: string; token: string; at: number; testCode?: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [typedName, setName] = useState<string | null>(null);
  const [typedPhone, setPhone] = useState<string | null>(null);
  const name = typedName ?? defaultName;
  const phone = typedPhone ?? defaultPhone;

  const root = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const checking = useRef(false);
  /** Signed in, but the rest of the site hasn't been told yet. */
  const untold = useRef(false);
  const done = useRef({ onSuccess, onClose });
  useEffect(() => {
    done.current = { onSuccess, onClose };
  });

  const held = busy || step === "right";
  useEffect(() => onBusyChange?.(held), [held, onBusyChange]);
  // Closing on the name step still leaves them signed in, so the page has to know.
  useEffect(
    () => () => {
      if (untold.current) void refreshSession(true);
    },
    [],
  );

  // On a phone the title gets the focus, not the field, so the keyboard doesn't jump up on its own.
  useEffect(() => {
    if (from === "none") return;
    const id = requestAnimationFrame(() => {
      const field = root.current?.querySelector<HTMLElement>("[data-first]");
      // Already tapped, so leave them to type.
      if (field && field === document.activeElement) return;
      (hasMouse() && field ? field : titleRef.current)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
    // Once for each step, not each time the direction is set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step === "right" ? "code" : step]);

  const go = (next: Step, side: "left" | "right") => {
    setFrom(side);
    setTrouble(null);
    setStep(next);
  };
  const focus = (id: string) => document.getElementById(id)?.focus();

  /** Lets the page know, through the aeroplane window when it can be shown. */
  const enter = useCallback(
    async (user: AuthUser) => {
      const finish = () => {
        untold.current = false;
        // The header and any open form (like the booking page) switch to signed in straight away.
        void refreshSession(true);
        done.current.onSuccess?.(user);
        const destination = redirectUrl || new URLSearchParams(window.location.search).get("redirect");
        if (destination) router.push(destination);
        else done.current.onClose?.();
        router.refresh();
      };
      const shown = await import("@/lib/cabin-window").then((w) => w.throughTheWindow(finish)).catch(() => false);
      if (shown) return;
      finish();
      toast.success("You’re signed in", { description: user.email });
    },
    [redirectUrl, router],
  );

  async function sendCode(to: string, again = false) {
    if (busy) return;
    setBusy(true);
    setTrouble(null);
    try {
      const res = await api<{ challengeToken: string; debugOtp?: string }>("/api/auth/otp/send", { body: { email: to }, timeoutMs: 30_000 });
      setSent({ email: to, token: res.challengeToken, at: Date.now(), testCode: res.debugOtp });
      setCode("");
      if (again) codeRef.current?.focus({ preventScroll: true });
      else go("code", "right");
      // Opened while they look for the code, so the window is ready when it's right.
      void import("@/lib/cabin-window").then((w) => w.readyWindow()).catch(() => undefined);
    } catch (err) {
      setTrouble({ text: inMinutes(guestMessage(err, "We couldn’t send the code. Check your connection and try again.")) });
    } finally {
      setBusy(false);
    }
  }

  function submitEmail(e: FormEvent) {
    e.preventDefault();
    const to = cleanEmail(email);
    if (!isEmail(to)) {
      setTrouble({ text: to ? "That email looks unfinished. It needs an @ and an ending, like gmail.com." : "Type your email first." });
      focus("auth-email");
      return;
    }
    void sendCode(to);
  }

  async function check(given: string) {
    if (!sent || given.length !== 6 || checking.current) return;
    checking.current = true;
    setBusy(true);
    setTrouble(null);
    try {
      // Signing in can wait on a cold server and the database, so it gets longer than usual.
      const user = await api<AuthUser>("/api/auth/otp/verify", { body: { email: sent.email, otp: given, challengeToken: sent.token }, timeoutMs: 30_000 });
      untold.current = true;
      setStep("right");
      // The phone's keyboard goes away now, while the boxes turn green, and not in the middle of what comes next.
      codeRef.current?.blur();
      if (user.name && user.name !== user.email.split("@")[0]) void import("@/lib/cabin-window").then((w) => w.setWindow()).catch(() => undefined);
      window.setTimeout(() => {
        // Already closed or gone elsewhere: the page has been told on the way out.
        if (!root.current) return;
        if (user.name && user.name !== user.email.split("@")[0]) void enter(user);
        else {
          setNewcomer(user);
          go("name", "right");
        }
      }, SEEN_MS);
    } catch (err) {
      if (err instanceof ApiError && err.code === "PASSWORD_REQUIRED") {
        go("email", "left");
        setTrouble({ text: "This email belongs to our team, so it can’t sign in here. Use another one." });
        return;
      }
      const t = codeTrouble(err);
      setTrouble(t);
      if (t.next !== "again") setCode("");
    } finally {
      checking.current = false;
      setBusy(false);
    }
  }
  const [newcomer, setNewcomer] = useState<AuthUser | null>(null);

  /** Typing the sixth digit, pasting, and the phone's own suggestion all end here, and all of them submit. */
  const typeCode = (raw: string) => {
    const digits = raw.length > 6 ? (codeIn(raw) ?? raw.replace(/\D/g, "").slice(0, 6)) : raw.replace(/\D/g, "");
    setCode(digits);
    if (digits) setTrouble(null);
    if (digits.length === 6 && digits !== code) void check(digits);
  };
  async function pasteCode() {
    const text = await navigator.clipboard.readText().catch(() => null);
    const found = text ? codeIn(text) : null;
    if (found) typeCode(found);
    else setTrouble({ text: text === null ? "We couldn’t read what you copied. Press and hold the boxes, then Paste." : "No code to paste. Copy the 6 digits from the email." });
  }

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const full = name.trim();
    if (full.length < 2) {
      setTrouble({ text: "Enter your full name, at least two letters." });
      focus("auth-new-name");
      return;
    }
    if (busy || !newcomer) return;
    setTrouble(null);
    setBusy(true);
    (document.activeElement as HTMLElement | null)?.blur();
    void import("@/lib/cabin-window").then((w) => w.setWindow()).catch(() => undefined);
    let user = newcomer;
    try {
      await api("/api/user/profile", { method: "PATCH", body: { name: full, phone: phone.trim() || undefined } });
      user = { ...newcomer, name: full, phone: phone.trim() || newcomer.phone };
    } catch {
      // They're signed in either way; say the name didn't stick so it can be added later.
      toast.warning("You’re signed in, but your name didn’t save", { description: "Add it any time in Account, Personal information." });
    }
    await enter(user);
    setBusy(false);
  }

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password.trim()) {
      setTrouble({ text: email.trim() ? "Enter your password." : "Enter your email or phone number." });
      focus(email.trim() ? "pwd-val" : "pwd-ident");
      return;
    }
    setTrouble(null);
    setBusy(true);
    try {
      const user = await api<AuthUser>("/api/auth/login", { body: { email: email.trim(), password: password.trim() } });
      untold.current = true;
      await enter(user);
    } catch (err) {
      setTrouble({
        text:
          err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
            ? "That email or phone and password don’t match. Check both, or sign in with a code instead."
            : inMinutes(guestMessage(err, "We couldn’t sign you in. Check your connection and try again.")),
      });
    } finally {
      setBusy(false);
    }
  }

  const onCode = step === "code" || step === "right";
  const error = trouble && !onCode ? <Problem>{trouble.text}</Problem> : null;
  const invalid = error ? { "aria-invalid": true, "aria-describedby": "auth-form-error" } : {};
  // Said only when there is something to explain; otherwise the headline is enough.
  const plain = scene && !title;
  const words: Record<"email" | "code" | "name" | "password", { title: string; line?: string }> = {
    email: { title: title ?? "Places worth keeping", line: subtitle ?? (tripName ? `Sign in to carry on booking ${tripName}` : "Sign in with your email") },
    code: { title: "Enter the code", line: "We sent it to" },
    name: { title: "What’s your name?", line: "For your tickets and trip documents" },
    password: { title: "Use your password", line: "With the email or phone on your account." },
  };
  const said = words[step === "right" ? "code" : step];
  const loud = plain && step === "email";

  const form = (
    <div className={scene ? s.form : undefined}>
      {!scene && !hideLogo ? (
        <div className="mb-3 flex justify-center">
          <Logo tone="paper" size="sm" priority />
        </div>
      ) : null}
      <div key={step === "right" ? "code" : step} className={s.step} data-from={from}>
        <h2
          id="auth-modal-title"
          ref={titleRef}
          tabIndex={-1}
          aria-label={loud ? "Sign in. Places worth keeping" : undefined}
          className={`text-center outline-none ${loud ? `${anton.className} ${s.headline}` : "text-2xl font-bold tracking-[-0.02em] text-ink"}`}
        >
          {said.title}
        </h2>
        <p className="mt-1 text-center text-base text-ink-soft text-pretty">{said.line}</p>

        {step === "email" ? (
          <form onSubmit={submitEmail} noValidate className="mt-5 grid gap-3">
            <div>
              <input
                id="auth-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                aria-label="Your email"
                placeholder="Your email"
                value={email}
                readOnly={busy}
                {...invalid}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (trouble) setTrouble(null);
                }}
                className={s.field}
                data-first
              />
              {error}
            </div>
            <Submit busy={busy} label="Continue" busyLabel="Sending your code" />
            <p className="mt-1 text-center text-sm">
              <button type="button" className={s.link} disabled={busy} onClick={() => go("password", "right")}>
                Use a password instead
              </button>
            </p>
            <p className="text-center text-[0.8125rem] leading-normal text-ink-muted">
              By continuing you agree to our{" "}
              <Link href="/terms/" target="_blank" className="underline underline-offset-2 hover:text-ink">
                terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy/" target="_blank" className="underline underline-offset-2 hover:text-ink">
                privacy
              </Link>
              .
            </p>
          </form>
        ) : onCode && sent ? (
          <CodeStep
            sent={sent}
            code={code}
            typeCode={typeCode}
            pasteCode={() => void pasteCode()}
            check={() => void check(code)}
            resend={() => void sendCode(sent.email, true)}
            change={() => {
              setCode("");
              setEmail(sent.email);
              go("email", "left");
            }}
            trouble={trouble}
            busy={busy}
            right={step === "right"}
            field={codeRef}
          />
        ) : step === "name" ? (
          <form onSubmit={saveName} noValidate className="mt-5 grid gap-3">
            <div>
              <input id="auth-new-name" type="text" autoComplete="name" aria-label="Your full name" placeholder="Your full name" value={name} readOnly={busy} {...invalid} onChange={(e) => { setName(e.target.value); if (trouble) setTrouble(null); }} className={s.field} data-first />
              {error}
            </div>
            <input id="auth-new-phone" type="tel" autoComplete="tel" aria-label="Mobile number, optional, for trip updates" placeholder="Mobile number (optional)" value={phone} readOnly={busy} onChange={(e) => setPhone(e.target.value)} className={s.field} />
            <Submit busy={busy} label="Save and continue" busyLabel="Saving" />
          </form>
        ) : (
          <form onSubmit={submitPassword} noValidate className="mt-5 grid gap-3">
            <input id="pwd-ident" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-label="Email or phone" placeholder="Email or phone" value={email} readOnly={busy} onChange={(e) => { setEmail(e.target.value); if (trouble) setTrouble(null); }} className={s.field} data-first />
            <div>
              <div className="relative">
                <input id="pwd-val" type={showPassword ? "text" : "password"} autoComplete="current-password" aria-label="Password" placeholder="Password" value={password} readOnly={busy} {...invalid} onChange={(e) => { setPassword(e.target.value); if (trouble) setTrouble(null); }} className={s.field} style={{ paddingRight: 72 }} />
                <button type="button" onClick={() => setShowPassword((on) => !on)} aria-label={showPassword ? "Hide password" : "Show password"} className={`${s.link} absolute right-2 top-1 grid h-11 min-w-14 place-items-center text-sm`}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {error}
            </div>
            <Submit busy={busy} label="Sign in" busyLabel="Signing in" />
            <p className="mt-1 text-center text-sm">
              <button type="button" className={s.link} disabled={busy} onClick={() => go("email", "left")}>
                Use an email code instead
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );

  if (!scene) {
    return (
      <div ref={root}>
        <SmoothHeight>{form}</SmoothHeight>
      </div>
    );
  }
  return (
    <div
      ref={root}
      className={s.stage}
      onFocus={(e) => setTyping(e.target instanceof HTMLInputElement)}
      onBlur={() => setTyping(false)}
    >
      <SignInScene code={onCode || step === "name"} sentAt={sent?.at ?? 0} wrong={trouble?.next === "retype"} resting={typing} />
      <div className={s.paper}>
        <SmoothHeight>{form}</SmoothHeight>
      </div>
      {onClose && step !== "right" ? (
        <button type="button" className={s.close} onClick={onClose} disabled={busy} aria-label="Close">
          <span>
            <HouseIcon name="close" size={18} />
          </span>
        </button>
      ) : null}
    </div>
  );
}

/** What went wrong, under the thing to fix. It takes no room until it's needed. */
function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" id="auth-form-error" className={`${s.note} px-4 pt-2 text-sm text-crimson-deep`}>
      {children}
    </p>
  );
}

function Submit({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    // Not disabled while it works, so the keyboard and the focus stay where they are.
    <button type="submit" aria-disabled={busy || undefined} aria-label={busy ? busyLabel : undefined} className={`${s.button} ${s.ink}`}>
      {busy ? <Spinner size={18} /> : label}
    </button>
  );
}

interface CodeStepProps {
  sent: { email: string; at: number; testCode?: string };
  code: string;
  typeCode: (raw: string) => void;
  pasteCode: () => void;
  check: () => void;
  resend: () => void;
  change: () => void;
  trouble: Trouble | null;
  busy: boolean;
  right: boolean;
  field: React.Ref<HTMLInputElement>;
}

/** The code is in the mail. The two things people do next, open it and paste, are one tap each. */
function CodeStep({ sent, code, typeCode, pasteCode, check, resend, change, trouble, busy, right, field }: CodeStepProps) {
  const now = useNow(!right);
  const pasteable = useSyncExternalStore(never, canPaste, () => false);
  const age = Math.max(0, now - sent.at);
  const old = age >= GOOD_FOR;
  const over = old || trouble?.next === "renew";
  const inbox = inboxFor(sent.email);
  const full = code.length === 6;

  const line = right
    ? "That’s the one"
    : busy
      ? full
        ? "Checking your code"
        : "Sending a new code"
      : (trouble?.text ?? (old ? "That code was good for 10 minutes. Get a new one." : age > LOOK_IN_SPAM_AFTER ? "Not there yet? Look in spam or Promotions." : "The code works for 10 minutes."));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) check();
      }}
    >
      <p className="mt-2.5 text-center">
        <button type="button" onClick={change} disabled={busy || right} aria-label={`Sent to ${sent.email}. Change the email`} className={s.pill}>
          <span className="truncate">{sent.email}</span>
          <HouseIcon name="edit" size={16} className="shrink-0 text-ink-soft" />
        </button>
      </p>
      {sent.testCode ? (
        <p data-test-code className="mt-2 text-center text-sm text-ink-muted">
          Test code: <strong className="tnum text-ink">{sent.testCode}</strong>
        </p>
      ) : null}

      <div className="mt-5">
        <CodeField ref={field} value={code} onChange={typeCode} busy={busy || over} look={right ? "right" : trouble?.next === "retype" ? "wrong" : "plain"} />
      </div>
      <p id="auth-code-status" role={trouble && !busy ? "alert" : "status"} className={`mt-3 text-center leading-6 ${right ? "text-base font-semibold text-ok-paper" : `text-sm ${trouble && !busy ? "text-crimson-deep" : "text-ink-muted"}`}`}>
        {line}
      </p>

      <div className={`${s.rest} mt-4`} data-back={right || undefined}>
        {over ? (
          <button type="button" onClick={resend} aria-disabled={busy || undefined} className={`${s.button} ${s.ink}`}>
            {busy ? <Spinner size={18} /> : "Send a new code"}
          </button>
        ) : trouble?.next === "again" && full ? (
          <Submit busy={busy} label="Try this code again" busyLabel="Checking your code" />
        ) : inbox || pasteable ? (
          <div className="flex gap-3">
            {inbox ? (
              <a href={inbox.href} target="_blank" rel="noopener noreferrer" className={`${s.button} ${s.ink}`}>
                Open {inbox.name}
              </a>
            ) : null}
            {pasteable ? (
              <button type="button" onClick={pasteCode} disabled={busy || right} className={`${s.button} ${inbox ? s.quiet : s.ink}`}>
                Paste code
              </button>
            ) : null}
          </div>
        ) : null}
        {over ? null : (
          <p className="mt-3 text-center text-sm text-ink-muted tnum">
            {age < RESEND_AFTER ? (
              `You can ask for another in ${countdown(RESEND_AFTER - age)}`
            ) : (
              <button type="button" onClick={resend} disabled={busy || right} className={s.link}>
                Send another code
              </button>
            )}
          </p>
        )}
      </div>
    </form>
  );
}

export function AuthModal({ isOpen, onClose, ...rest }: AuthModalProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="scene" labelledBy="auth-modal-title" busy={busy} mediaTop bodyClassName="p-0">
      <AuthForm {...rest} scene onClose={onClose} onBusyChange={setBusy} />
    </Modal>
  );
}
