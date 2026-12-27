"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { invalidateTicketDomain } from "@/lib/admin-query";
import { displayCategoryLabel, getStatusMeta } from "@/lib/admin/status";
import { crmKeys, invalidateCustomerViews } from "@/lib/admin/ui/query-keys";
import { toastError } from "@/lib/admin/error-toast";
import { useSessionDraft } from "@/lib/admin/ui/use-session-draft";
import { formatDateTime, whatsappHref } from "@/lib/admin/ui/format";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Field, Select } from "@/components/admin/ui/Field";
import { DrawerSection } from "@/components/admin/ui/DetailList";
import { WhatsAppActivity } from "@/components/admin/whatsapp/WhatsAppActivity";
import { ErrorState } from "@/components/admin/ui/EmptyState";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";
import { SlaPill, WaitingSince } from "./SlaPill";
import { TicketConversation } from "./TicketConversation";
import { ReplyComposer } from "./ReplyComposer";
import { TicketBookingPanel, refundReplyText } from "./TicketBookingPanel";
import type { DeepTicketDetail, TicketPriority, TicketStatus } from "./types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"];
const PRIORITIES: TicketPriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW"];

type TicketPatch = { status?: TicketStatus; priority?: TicketPriority; resolutionNotes?: string };

export function TicketDrawer({ ticketNumber, onClose }: { ticketNumber: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const detailKey = crmKeys.ticketDetail(ticketNumber ?? "");
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: () => api<{ ticket: DeepTicketDetail }>(`/api/admin/tickets/${encodeURIComponent(ticketNumber ?? "")}`),
    enabled: Boolean(ticketNumber),
    select: (res) => res.ticket,
  });
  const ticket = detail.data;

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: detailKey }),
      invalidateTicketDomain(queryClient),
      invalidateCustomerViews(queryClient),
      queryClient.invalidateQueries({ queryKey: ["admin", "whatsapp"] }),
    ]);
  };

  const update = useMutation({
    mutationFn: (patch: TicketPatch) =>
      api(`/api/admin/tickets/${encodeURIComponent(ticketNumber ?? "")}`, { method: "PATCH", body: patch }),
    onSuccess: async (_res, patch) => {
      const what = patch.status
        ? patch.status === "CLOSED"
          ? `${ticketNumber} closed`
          : `${ticketNumber} marked ${getStatusMeta(patch.status).label.toLowerCase()}`
        : patch.priority
          ? `${ticketNumber} is now ${getStatusMeta(patch.priority).label.toLowerCase()} priority`
          : `${ticketNumber} updated`;
      toast.success(what);
      await refreshAll();
    },
    onError: (err, patch) =>
      toastError(
        patch.status === "CLOSED"
          ? `Couldn't close ${ticketNumber}`
          : patch.priority
            ? `Couldn't change the priority of ${ticketNumber}`
            : `Couldn't change the status of ${ticketNumber}`,
        err,
        { state: "It's unchanged." }
      ),
  });

  return (
    <Drawer
      open={Boolean(ticketNumber)}
      onClose={onClose}
      size="lg"
      title={ticket?.subject ?? ticketNumber ?? "Ticket"}
      badge={ticket && <StatusBadge status={ticket.status} />}
      subtitle={
        ticket ? `${ticket.ticketNumber} · ${displayCategoryLabel(ticket.category)} · opened ${formatDateTime(ticket.createdAt)}` : undefined
      }
      footer={
        ticket &&
        ticket.status !== "CLOSED" && (
          <Button
            icon="checkCircle"
            loading={update.isPending && update.variables?.status === "CLOSED"}
            disabled={update.isPending}
            onClick={() => update.mutate({ status: "CLOSED" })}
          >
            Close ticket
          </Button>
        )
      }
    >
      {detail.isLoading ? (
        <LoadingArea label="Loading ticket" className="min-h-64" />
      ) : detail.error || !ticket ? (
        <ErrorState title="Couldn't load this ticket" error={detail.error} onRetry={() => detail.refetch()} />
      ) : (
        <TicketBody
          key={ticket.ticketNumber}
          ticket={ticket}
          updating={update.isPending ? (update.variables?.priority ? "priority" : "status") : null}
          onUpdate={(patch) => {
            if (!update.isPending) update.mutate(patch);
          }}
          onChanged={refreshAll}
        />
      )}
    </Drawer>
  );
}

function TicketBody({
  ticket,
  updating,
  onUpdate,
  onChanged,
}: {
  ticket: DeepTicketDetail;
  /** Which control is saving right now, if any. */
  updating: "priority" | "status" | null;
  onUpdate: (patch: TicketPatch) => void;
  onChanged: () => Promise<void>;
}) {
  // Kept for this tab even if the drawer closes, so a half-written reply isn't lost.
  const [draft, setDraft] = useSessionDraft(`ticket-reply:${ticket.ticketNumber}`);

  return (
    <div className="space-y-3">
      {ticket.sla && (ticket.sla.state !== "none" || ticket.sla.waitingOnTeamSince) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-2.5">
          <SlaPill sla={ticket.sla} />
          <WaitingSince since={ticket.sla.waitingOnTeamSince} />
        </div>
      )}

      <DrawerSection title="Customer" action={<CustomerLink email={ticket.customerEmail} />}>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-stone-900">{ticket.customerName}</p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-stone-600">
              <a href={`mailto:${ticket.customerEmail}`} className="hover:underline">
                {ticket.customerEmail}
              </a>
              {ticket.customerPhone && (
                <>
                  <a href={`tel:${ticket.customerPhone}`} className="oxd-num hover:underline">
                    {ticket.customerPhone}
                  </a>
                  <a
                    href={whatsappHref(ticket.customerPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    WhatsApp
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-72">
            <Field label="Priority">
              {(control) => (
                <Select
                  {...control}
                  value={ticket.priority}
                  loading={updating === "priority"}
                  disabled={updating !== null}
                  onChange={(e) => onUpdate({ priority: e.target.value as TicketPriority })}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {getStatusMeta(p).label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Status">
              {(control) => (
                <Select
                  {...control}
                  value={ticket.status}
                  loading={updating === "status"}
                  disabled={updating !== null}
                  onChange={(e) => onUpdate({ status: e.target.value as TicketStatus })}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {getStatusMeta(s).label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        </div>
      </DrawerSection>

      {ticket.booking && (
        <DrawerSection title="Linked booking" flush>
          <TicketBookingPanel
            booking={ticket.booking}
            onRefundSynced={onChanged}
            onInsertRefund={(rf) => setDraft(refundReplyText(ticket.customerName, rf))}
          />
        </DrawerSection>
      )}

      <DrawerSection title="Conversation" aria-label="Conversation">
        <TicketConversation messages={ticket.messages} customerName={ticket.customerName} />
      </DrawerSection>

      {ticket.status !== "CLOSED" ? (
        <DrawerSection title="Reply">
          <ReplyComposer
            ticketNumber={ticket.ticketNumber}
            customerName={ticket.customerName}
            draft={draft}
            onDraftChange={setDraft}
            onSent={onChanged}
          />
        </DrawerSection>
      ) : (
        <p className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-[13px] text-stone-500">
          This ticket is closed{ticket.resolutionNotes ? `: ${ticket.resolutionNotes}` : "."} Reopen it from Status to reply.
        </p>
      )}

      <WhatsAppActivity ticketNumber={ticket.ticketNumber} />
    </div>
  );
}
