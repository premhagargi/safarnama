import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Keyboard, Platform } from "react-native";
import { api } from "~/lib/api";
import { openWindow } from "../window/window";
import { haptic } from "~/lib/haptics";
import { joinSaved } from "~/lib/savedSync";
import { signedIn, type Guest, type Tokens } from "~/lib/session";
import { lastEmailStore, waitingStore } from "./waiting";
import { cleanEmail, isEmail, troubleWith, waitWords, type CodeTrouble } from "./words";

/** The time now, kept right while it's looked at and the moment the guest comes back from their mail. */
export function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 500);
    const sub = AppState.addEventListener("change", (s) => s === "active" && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [on]);
  return now;
}

export function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const subs = [Keyboard.addListener("keyboardDidShow", () => setUp(true)), Keyboard.addListener("keyboardDidHide", () => setUp(false))];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return up;
}

function deviceName(): string {
  if (Platform.OS === "ios") return "iPhone";
  if (Platform.OS === "android") return `${Platform.constants.Brand ?? ""} ${Platform.constants.Model ?? "Android phone"}`.trim();
  return "Browser";
}

/** The six boxes turn green one after another, then stay a moment so it sinks in, before the window. */
const SEEN_MS = 950;

/** Everything the sign-in drawer and the first screen do, without how they look. */
export function useSignIn(onDone: () => void) {
  const waiting = waitingStore.useValue();
  const last = lastEmailStore.useValue();
  const [typed, setTyped] = useState<string | null>(null);
  const [tripNews, setTripNews] = useState(false);
  const [busy, setBusy] = useState<"sending" | "checking" | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [code, setCodeState] = useState("");
  const [trouble, setTrouble] = useState<CodeTrouble | null>(null);
  const [done, setDone] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const email = typed ?? waiting?.email ?? last;

  const setEmail = (next: string) => {
    setTyped(next);
    setEmailError(null);
  };

  const send = useCallback(
    async (to: string): Promise<boolean> => {
      const address = cleanEmail(to);
      if (!isEmail(address)) {
        setEmailError(address ? "That email looks unfinished. It needs an @ and an ending, like gmail.com." : "Type your email first.");
        haptic.fix();
        return false;
      }
      setBusy("sending");
      setEmailError(null);
      setTrouble(null);
      try {
        const { challengeToken } = await api<{ challengeToken: string }>("/api/auth/otp/send", { body: { email: address, purpose: "account" }, anonymous: true, timeoutMs: 30_000 });
        setCodeState("");
        waitingStore.set({ email: address, challengeToken, sentAt: Date.now(), tripNews });
        return true;
      } catch (e) {
        haptic.fix();
        const text = waitWords(e);
        setEmailError(text);
        setTrouble({ text, next: "again" });
        return false;
      } finally {
        if (alive.current) setBusy(null);
      }
    },
    [tripNews]
  );

  const check = useCallback(
    async (given: string) => {
      const w = waitingStore.get();
      if (!w || given.length !== 6) return;
      setBusy("checking");
      setTrouble(null);
      try {
        const { session, ...guest } = await api<Guest & { session: Tokens }>("/api/auth/otp/verify", {
          body: { email: w.email, otp: given, challengeToken: w.challengeToken, tripNews: w.tripNews, device: deviceName() },
          anonymous: true,
          timeoutMs: 30_000,
        });
        await signedIn({ id: guest.id, email: guest.email, name: guest.name, phone: guest.phone }, session);
        lastEmailStore.set(w.email);
        void joinSaved();
        haptic.done();
        setDone(true);
        // The page changes behind the aeroplane window, so the guest goes through it into where they were heading.
        setTimeout(
          () =>
            openWindow(() => {
              waitingStore.set(null);
              if (alive.current) onDone();
            }),
          SEEN_MS
        );
      } catch (e) {
        haptic.fix();
        const t = troubleWith(e);
        setTrouble(t);
        if (t.next === "retype" || t.next === "renew") setCodeState("");
        if (t.next === "email") {
          setEmailError(t.text);
          waitingStore.set(null);
        }
      } finally {
        if (alive.current) setBusy(null);
      }
    },
    [onDone]
  );

  /** Typing the sixth digit, pasting, and the keyboard's own suggestion all end here, and all of them submit. */
  const setCode = (next: string) => {
    const digits = next.replace(/\D/g, "").slice(0, 6);
    setCodeState(digits);
    if (digits) setTrouble(null);
    if (digits.length === 6 && digits !== code) void check(digits);
  };

  /** Pasted something that has no code in it. */
  const nothingCopied = () => setTrouble({ text: "No code to paste. Copy the 6 digits from the mail.", next: "again" });

  const changeEmail = () => {
    setTyped(waiting?.email ?? email);
    setTrouble(null);
    setCodeState("");
    waitingStore.set(null);
  };

  return {
    step: done ? ("done" as const) : waiting ? ("code" as const) : ("email" as const),
    waiting,
    email,
    setEmail,
    emailError,
    tripNews,
    setTripNews,
    busy,
    send,
    code,
    setCode,
    check: () => check(code),
    resend: () => (waiting ? send(waiting.email) : Promise.resolve(false)),
    trouble,
    nothingCopied,
    changeEmail,
  };
}

export type SignIn = ReturnType<typeof useSignIn>;
