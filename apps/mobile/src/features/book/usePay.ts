import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { api, ApiError, explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import type { Guest } from "~/lib/session";
import type { OpenDate } from "~/lib/trips";
import { toast } from "~/ui/toast";
import { draftStore, forgetDraft, keyFor, type Draft } from "./draft";
import { manifest } from "./rules";

export type PayTrouble = { text: string; next: "again" | "seats" };

function troubleOf(e: unknown): PayTrouble {
  const code = e instanceof ApiError ? e.code : undefined;
  if (code === "SEATS_UNAVAILABLE") return { text: `${e instanceof Error ? e.message.replace(/\b1 seat\(s\)/, "1 seat").replace("seat(s)", "seats").replace(/\.$/, "") : "Those seats just went"}. Nothing was charged. Pick fewer people or another date.`, next: "seats" };
  if (code === "DEPARTURE_PASSED") return { text: "This date has left. Pick another one.", next: "seats" };
  if (code === "PRICE_CHANGED") return { text: "The price changed while you were here. This is the new total, so check it and pay again.", next: "again" };
  if (code === "TIMEOUT") return { text: "This is taking longer than usual. Try again, and we’ll pick up the same booking. You won’t book twice.", next: "again" };
  return { text: `${explain(e)} Nothing was charged.`, next: "again" };
}

/**
 * Books, then pays with the site's demo checkout: a real booking and payment
 * record, no money. The same key goes with every try, so a lost answer or a
 * double tap can't book twice.
 */
export function usePay() {
  const client = useQueryClient();
  const [step, setStep] = useState<"booking" | "paying" | null>(null);
  const [trouble, setTrouble] = useState<PayTrouble | null>(null);
  const running = useRef(false);

  const pay = async (draft: Draft, date: OpenDate, guest: Guest, amount: number) => {
    if (running.current) return;
    running.current = true;
    setTrouble(null);
    setStep("booking");
    const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["mine"] }), client.invalidateQueries({ queryKey: ["live"] })]);
    try {
      const body = {
        packageSlug: date.slug,
        travellers: draft.count,
        leadName: draft.you.name.trim(),
        leadEmail: guest.email,
        leadPhone: draft.phone.trim(),
        manifest: manifest(draft),
        emergencyContact: { name: draft.emergency.name.trim(), phone: draft.emergency.phone.trim(), relation: draft.emergency.relation.trim() },
        whatsappUpdates: draft.whatsapp,
        insuranceConfirmed: draft.insured,
        dietary: "Standard",
        roomPreference: draft.room,
        paymentChoice: "full",
        payableAmount: amount,
      };
      const booking = await api<{ bookingNumber: string; accessToken: string }>("/api/bookings", {
        body: { ...body, idempotencyKey: keyFor(JSON.stringify(body)) },
        timeoutMs: 60_000,
      });
      setStep("paying");
      const open = (paid: boolean) => {
        forgetDraft();
        void refresh();
        router.dismissTo("/trips");
        router.push({ pathname: "/booked/[number]", params: { number: booking.bookingNumber, ...(paid ? { fresh: "1" } : {}) } });
      };
      try {
        if (draft.split && draft.count > 1) {
          // Split: one share each; the lead pays theirs now, which confirms the seats.
          const path = `/api/user/bookings/${encodeURIComponent(booking.bookingNumber)}/split`;
          await api(path, { body: {}, timeoutMs: 60_000 });
          await api(path, { body: { pay: "mine" }, timeoutMs: 60_000 });
        } else {
          await api("/api/payments/demo", { body: { bookingNumber: booking.bookingNumber, paymentChoice: "full" }, headers: { "x-booking-token": booking.accessToken }, timeoutMs: 60_000 });
        }
        haptic.done();
        open(true);
      } catch (e) {
        // The seats are theirs; only the payment is left. Their booking has a button for it.
        haptic.fix();
        toast(`The payment didn’t finish. ${explain(e)} Your booking is saved.`);
        open(false);
      }
    } catch (e) {
      haptic.fix();
      void refresh();
      setTrouble(troubleOf(e));
    } finally {
      running.current = false;
      setStep(null);
    }
  };

  return { pay, step, trouble, clearTrouble: () => setTrouble(null), busy: step !== null, draft: draftStore.useValue() };
}
