"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatDateTime } from "@/lib/admin/ui/format";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { SectionTitle } from "@/components/admin/ui/DetailList";
import { WA_STATUS, lastEvent, type WhatsAppList, type WhatsAppMessageView } from "./types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

/**
 * WhatsApp messages for one booking or one ticket, newest first, with
 * "Send again" on a failed one. Lives inside the booking and ticket drawers.
 */
export function WhatsAppActivity({ bookingNumber, ticketNumber }: { bookingNumber?: string; ticketNumber?: string }) {
  const filter: Record<string, string> = bookingNumber ? { bookingNumber } : { ticketNumber: ticketNumber ?? "" };
  const query = useQuery({
    queryKey: crmKeys.whatsappMessages(filter),
    queryFn: () => api<WhatsAppList>(`/api/admin/whatsapp/messages?${new URLSearchParams({ ...filter, limit: "10" })}`),
    // A message goes out just after the reply or confirmation; look again until it settles.
    refetchInterval: (q) => (q.state.data?.messages.some((m) => m.status === "QUEUED") ? 3000 : false),
  });

  const subject = bookingNumber ? "booking" : "request";

  return (
    <section>
      <SectionTitle>WhatsApp</SectionTitle>
      {query.isPending ? (
        <div className="rounded-xl border border-stone-200 px-4 py-3">
          <LoadingArea label="Loading WhatsApp messages" className="min-h-10" />
        </div>
      ) : query.isError ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 px-4 py-3">
          <p className="text-[13px] text-stone-600">{errorMessage(query.error)}</p>
          <Button size="sm" icon="refresh" loading={query.isFetching} onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.data.messages.length === 0 ? (
        <p className="text-[13px] text-stone-600">
          Nothing sent on WhatsApp for this {subject}. Guests get updates here only if they ticked the WhatsApp box when booking.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
          {query.data.messages.map((m) => (
            <MessageRow key={m.id} m={m} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MessageRow({ m }: { m: WhatsAppMessageView }) {
  const qc = useQueryClient();
  const intent = useIntentKey();
  const meta = WA_STATUS[m.status];
  const event = lastEvent(m);

  const retry = useMutation({
    mutationFn: () =>
      api<{ message: WhatsAppMessageView }>(`/api/admin/whatsapp/messages/${encodeURIComponent(m.id)}/retry`, {
        method: "POST",
        idempotencyKey: intent.keyFor({ retry: m.id, attempts: m.attempts }),
      }),
    onSuccess: async ({ message }) => {
      intent.reset();
      if (message.status === "FAILED") toast.error("Still not sent", { description: message.reason ?? undefined });
      else if (message.status === "SKIPPED") toast("Not sent", { description: message.reason ?? undefined });
      else toast.success(`${message.kindLabel} sent again`);
      await qc.invalidateQueries({ queryKey: ["admin", "whatsapp"] });
    },
    onError: (e) => toast.error("Couldn't send it again", { description: errorMessage(e) }),
  });

  return (
    <li className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0 text-xs text-stone-600">
        <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-stone-900">
          {m.kindLabel}
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        </p>
        <p className="mt-0.5">
          {event.verb} {formatDateTime(event.at)} · <span className="oxd-num">{m.to}</span>
        </p>
        {m.reason && (
          <p className={m.status === "FAILED" ? "mt-0.5 text-red-700" : "mt-0.5 text-stone-600"}>{m.reason}</p>
        )}
      </div>
      {m.canRetry && (
        <Button size="sm" loading={retry.isPending} onClick={() => retry.mutate()}>
          Send again
        </Button>
      )}
    </li>
  );
}
