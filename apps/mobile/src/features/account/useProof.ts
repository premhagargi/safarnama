import { useState } from "react";
import { api } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { currentGuest } from "~/lib/session";
import { troubleWith, waitWords } from "../signin/words";

/** An emailed code, asked again before something private or final. Being signed in on this phone isn't enough for those. */
export function useProof(act: (proof: { code: string; challengeToken: string }) => Promise<void>) {
  const [token, setToken] = useState<string | null>(null);
  const [code, setCodeState] = useState("");
  const [busy, setBusy] = useState<"sending" | "checking" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const email = currentGuest()?.email ?? "";

  const send = async () => {
    setBusy("sending");
    setError(null);
    try {
      const sent = await api<{ challengeToken: string }>("/api/auth/otp/send", { body: { email, purpose: "account" }, timeoutMs: 30_000 });
      setToken(sent.challengeToken);
      setCodeState("");
    } catch (e) {
      haptic.fix();
      setError(waitWords(e));
    } finally {
      setBusy(null);
    }
  };

  const check = async (given: string) => {
    if (!token) return;
    setBusy("checking");
    setError(null);
    try {
      await act({ code: given, challengeToken: token });
    } catch (e) {
      haptic.fix();
      setError(troubleWith(e).text);
      setCodeState("");
    } finally {
      setBusy(null);
    }
  };

  const setCode = (next: string) => {
    const digits = next.replace(/\D/g, "").slice(0, 6);
    setCodeState(digits);
    if (digits) setError(null);
    if (digits.length === 6 && digits !== code) void check(digits);
  };
  return { email, sent: token !== null, code, setCode, busy, error, send };
}
export type Proof = ReturnType<typeof useProof>;
