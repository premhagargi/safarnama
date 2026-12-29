"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { toastError } from "@/lib/admin/error-toast";
import { getStatusMeta } from "@/lib/admin/status";
import { cn } from "@/lib/admin/ui/cn";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { Field, Select, Textarea } from "@/components/admin/ui/Field";
import { Button } from "@/components/admin/ui/Button";
import { Kbd } from "@/components/admin/ui/Badge";
import type { TicketStatus } from "./types";
import { useFeedbackFlash } from "@/lib/admin/ui/use-done-flash";

type Mode = "reply" | "note";
type After = "keep" | "WAITING_ON_CUSTOMER" | "RESOLVED";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "reply", label: "Reply to guest" },
  { value: "note", label: "Internal note" },
];

/**
 * Reply box. `draft`/`onDraftChange` are controlled so the drawer can insert text (e.g. refund ARN details).
 */
export function ReplyComposer({
  ticketNumber,
  customerName,
  draft,
  onDraftChange,
  onSent,
}: {
  ticketNumber: string;
  customerName: string;
  draft: string;
  onDraftChange: (value: string) => void;
  onSent: () => Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>("reply");
  const [after, setAfter] = useState<After>("WAITING_ON_CUSTOMER");
  const isNote = mode === "note";

  const flash = useFeedbackFlash();
  // A retry after a dropped connection reuses the key, so the guest never gets the same reply twice.
  const intent = useIntentKey();
  const send = useMutation({
    mutationFn: () => {
      const body = {
        message: draft.trim(),
        isInternalNote: isNote,
        ...(!isNote && after !== "keep" ? { newStatus: after } : {}),
      };
      return api<{ ticketStatus?: TicketStatus }>(`/api/admin/tickets/${encodeURIComponent(ticketNumber)}/messages/`, {
        body,
        idempotencyKey: intent.keyFor({ ticketNumber, ...body }),
      });
    },
    onSuccess: async (res) => {
      intent.reset();
      onDraftChange("");
      toast.success(isNote ? "Note added" : `Reply sent to ${customerName}`, {
        description: !isNote && res.ticketStatus ? `Ticket is now ${getStatusMeta(res.ticketStatus).label.toLowerCase()}.` : undefined,
      });
      await onSent();
      flash.succeed();
    },
    onError: (err) => {
      flash.fail();
      toastError(isNote ? "Couldn't save the note" : `Couldn't send your reply to ${customerName}`, err, {
        state: "Your message is still in the box.",
        ifUnsure: isNote
          ? "The answer was lost on the way back, so it may be saved. Press Save note again: it won't be added twice."
          : `The answer was lost on the way back, so it may have been sent. Press Send reply again: ${customerName} won't get it twice.`,
      });
    },
  });

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (draft.trim() && !send.isPending) send.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <SegmentedControl
        label="Message type"
        options={MODES}
        value={mode}
        onChange={(next) => {
          if (!send.isPending) setMode(next);
        }}
      />
      <Field label={isNote ? "Note for the team" : `Message to ${customerName}`} hideLabel>
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            value={draft}
            readOnly={send.isPending}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
            placeholder={isNote ? "Only the team sees this" : `Reply to ${customerName} by email`}
            className={cn(isNote && "border-amber-300 bg-amber-50/40")}
          />
        )}
      </Field>
      <div className="flex items-center justify-between gap-2">
        {!isNote ? (
          <Select
            aria-label="After sending, set the ticket to"
            value={after}
            disabled={send.isPending}
            onChange={(e) => setAfter(e.target.value as After)}
            className="min-w-0 flex-1 sm:max-w-60 sm:flex-none"
          >
            <option value="WAITING_ON_CUSTOMER">Then: waiting on guest</option>
            <option value="RESOLVED">Then: resolved</option>
            <option value="keep">Then: leave status</option>
          </Select>
        ) : (
          <span />
        )}
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-xs text-stone-500 sm:inline">
            <Kbd>⌘</Kbd> <Kbd>Enter</Kbd>
          </span>
          <Button type="submit" variant="primary" icon={isNote ? "lock" : "message"} loading={send.isPending} done={flash.done} failed={flash.failed} disabled={!draft.trim() && !flash.done}>
            {isNote ? "Save note" : "Send"}
          </Button>
        </div>
      </div>
    </form>
  );
}
