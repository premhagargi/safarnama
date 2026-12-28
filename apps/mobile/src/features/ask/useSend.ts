import * as Crypto from "expo-crypto";
import { useState } from "react";
import { api, explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { POLICY_VERSION } from "~/lib/site";
import { fingerprint, type Wrong } from "./rules";

export interface Inquiry {
  kind: "LEAD" | "TRIP" | "PARTNER" | "SCOUT";
  name: string;
  phone: string;
  email?: string;
  subject?: string;
  payload: Record<string, string | number | undefined>;
}

/** Sends one of the site's public forms. What was typed stays until it has gone through. */
export function useSend() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [wrong, setWrong] = useState<Wrong | null>(null);
  const [visit] = useState(() => Crypto.randomUUID());
  const fail = (w: Wrong) => {
    haptic.fix();
    setWrong(w);
  };
  const send = async (inquiry: Inquiry) => {
    if (state === "sending") return;
    setState("sending");
    setWrong(null);
    const body = { ...inquiry, name: inquiry.name.trim(), phone: inquiry.phone.trim(), payload: { ...inquiry.payload, consent: POLICY_VERSION } };
    try {
      await api("/api/inquiries", { body, idempotencyKey: `${visit}-${fingerprint(body)}` });
      haptic.done();
      setState("sent");
    } catch (e) {
      setState("idle");
      fail({ field: "form", text: explain(e) });
    }
  };
  return { state, busy: state === "sending", wrong, send, fail, clear: () => setWrong(null), error: (f: string) => (wrong?.field === f ? wrong.text : null) };
}
