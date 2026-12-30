"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { toastError } from "@/lib/error-toast";
import { rupees } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";
import { HouseIcon as Icon } from "@/components/ui/house-icons/HouseIcon";

type Share = { id: string; position: number; label: string; amount: number; dueAt: string; paidAt: string | null; paidByLead: boolean; path: string | null };
type Split = { ready: boolean; shares: Share[]; summary: { left: number; unpaid: number; windowClosed: boolean; dueAt: string | null } | null };

const splitKey = (n: string) => ["customer", "split", n] as const;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function usePay(bookingNumber: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (what: "mine" | "rest" | "start" | "undo") =>
      what === "undo"
        ? api(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/split`, { method: "DELETE" })
        : api(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/split`, { body: what === "start" ? {} : { pay: what } }),
    onSuccess: async (_d, what) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["customer", "bookings"] }), qc.invalidateQueries({ queryKey: splitKey(bookingNumber) })]);
      toast.success(
        what === "mine" ? "Your share is paid" : what === "rest" ? "Everything is paid" : what === "start" ? "Seats held. Send each person their link" : "You'll pay for everyone"
      );
    },
    onError: (e) => toastError("That didn't go through", e, { fallback: "Nothing was charged. Try again." }),
  });
}

const pill = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors disabled:cursor-wait disabled:opacity-70";

/** The hero's button on a split booking: the lead's own share. */
export function PayMyShare({ bookingNumber, className }: { bookingNumber: string; className: string }) {
  const pay = usePay(bookingNumber);
  const split = useQuery({ queryKey: splitKey(bookingNumber), queryFn: () => api<Split>(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/split`) });
  const mine = split.data?.shares.find((s) => s.position === 1);
  return (
    <button type="button" onClick={() => pay.mutate("mine")} disabled={pay.isPending || !mine} aria-busy={pay.isPending} className={`${className} min-w-[11rem] disabled:cursor-wait disabled:opacity-70`}>
      {pay.isPending ? <Spinner size={16} className="text-white" /> : null}
      {pay.isPending ? "Paying" : mine ? `Pay my share, ${rupees(mine.amount)}` : "Pay my share"}
    </button>
  );
}

/** A small offer beside "Pay": split an unpaid booking between the group. */
export function OfferSplit({ bookingNumber }: { bookingNumber: string }) {
  const pay = usePay(bookingNumber);
  return (
    <button
      type="button"
      onClick={() => pay.mutate("start")}
      disabled={pay.isPending}
      aria-busy={pay.isPending}
      className={`${pill} border border-paper-line bg-transparent text-ink hover:bg-paper-100`}
    >
      {pay.isPending ? <Spinner size={16} /> : null}
      Split with my group
    </button>
  );
}

/** Who in the group has paid, a link for each who hasn't, and the lead's way to pay the rest. */
export function SplitPanel({ bookingNumber }: { bookingNumber: string }) {
  const split = useQuery({ queryKey: splitKey(bookingNumber), queryFn: () => api<Split>(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/split`) });
  const pay = usePay(bookingNumber);
  const s = split.data;
  if (!s?.ready || !s.shares.length || !s.summary) {
    // Same height while loading, so the page doesn't jump when the list arrives.
    return split.isPending ? <div aria-hidden className="h-40 animate-pulse rounded-[20px] bg-paper-100 motion-reduce:animate-none" /> : null;
  }
  const { summary } = s;
  const nobodyPaid = s.shares.every((x) => !x.paidAt);
  const linkOf = (path: string) => `${window.location.origin}${path}`;
  const send = async (share: Share) => {
    const url = linkOf(share.path!);
    const text = `Your share for our trip is ${rupees(share.amount)}. Pay it here:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Your share of the trip", text, url });
        return;
      } catch {
        // Closed the sheet, or sharing isn't allowed: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`Link for ${share.label.split(/\s+/)[0]} copied`);
    } catch {
      window.prompt("Copy the payment link", url);
    }
  };

  return (
    <section aria-labelledby="split-h">
      <h2 id="split-h" className="h-block">Who has paid</h2>
      <ul className="grid">
        {s.shares.map((x) => (
          <li key={x.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-paper-line/70 py-2.5 last:border-b-0">
            <span className="min-w-0">
              <span className="block font-semibold text-ink">
                {x.label}
                {x.position === 1 ? <span className="font-normal text-ink-muted">, you</span> : null}
              </span>
              <span className="block text-sm text-ink-muted tnum">
                {rupees(x.amount)}
                {x.paidAt ? (x.paidByLead && x.position !== 1 ? ", paid by you" : ", paid") : ", not paid yet"}
              </span>
            </span>
            {x.paidAt ? (
              <Icon name="check" size={20} className="flex-none text-ok-paper" />
            ) : x.position === 1 ? (
              <button
                type="button"
                onClick={() => pay.mutate("mine")}
                disabled={pay.isPending}
                className="inline-flex min-h-10 flex-none cursor-pointer items-center gap-2 rounded-full bg-crimson px-4 text-[0.9375rem] font-semibold text-white hover:bg-crimson-deep disabled:cursor-wait disabled:opacity-70"
              >
                {pay.isPending && pay.variables === "mine" ? <Spinner size={14} className="text-white" /> : null}
                Pay
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void send(x)}
                className="inline-flex min-h-10 flex-none cursor-pointer items-center gap-2 rounded-full bg-paper-100 px-4 text-[0.9375rem] font-semibold text-ink hover:bg-paper-line"
              >
                <Icon name="copy" size={16} />
                Send link
              </button>
            )}
          </li>
        ))}
      </ul>
      {summary.unpaid > 0 ? (
        <div className="mt-3 grid gap-3">
          <p className="text-[0.9375rem] text-ink-muted">
            {summary.windowClosed
              ? `The 48 hours are up, so the ${rupees(summary.left)} still unpaid is yours to pay. The booking stays.`
              : `Everyone has until ${when(summary.dueAt!)} to pay. After that, you pay what's left and the booking stays.`}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => pay.mutate("rest")}
              disabled={pay.isPending}
              aria-busy={pay.isPending && pay.variables === "rest"}
              className={`${pill} ${summary.windowClosed ? "bg-crimson text-white hover:bg-crimson-deep" : "border border-paper-line bg-transparent text-ink hover:bg-paper-100"}`}
            >
              {pay.isPending && pay.variables === "rest" ? <Spinner size={16} /> : null}
              Pay the rest, {rupees(summary.left)}
            </button>
            {nobodyPaid ? (
              <button type="button" onClick={() => pay.mutate("undo")} disabled={pay.isPending} className={`${pill} bg-transparent px-2 text-crimson hover:underline`}>
                Pay for everyone instead
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
