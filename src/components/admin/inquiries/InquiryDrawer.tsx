"use client";

import { CameFromLine } from "@/components/admin/campaigns/CameFromLine";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { invalidateInquiryDomain } from "@/lib/admin-query";
import { displayKindLabel, getStatusMeta } from "@/lib/admin/status";
import { invalidateCustomerViews } from "@/lib/admin/ui/query-keys";
import { toastError } from "@/lib/admin/error-toast";
import { formatDateTime, humanize, whatsappHref } from "@/lib/admin/ui/format";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Badge, StatusBadge } from "@/components/admin/ui/Badge";
import { DetailList, DrawerSection } from "@/components/admin/ui/DetailList";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { Field, Textarea } from "@/components/admin/ui/Field";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";
import { INQUIRY_STATUSES, inquiryInterest, type InquiryItem, type InquiryStatus } from "./types";
import { useFeedbackFlash } from "@/lib/admin/ui/use-done-flash";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type InquiryPatch = { status?: InquiryStatus; adminNotes?: string };

function payloadValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") {
    // Nested answers read as "Adults: 2 · Children: 1", never as raw JSON.
    return (
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([k, v]) => `${humanize(k.replace(/([a-z])([A-Z])/g, "$1_$2"))}: ${typeof v === "object" ? payloadValue(v) : String(v)}`)
        .join(" · ") || "—"
    );
  }
  return String(value);
}

export function InquiryDrawer({
  id,
  inquiry,
  loading,
  onClose,
}: {
  id: string | null;
  inquiry: InquiryItem | undefined;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={inquiry?.name ?? "Inquiry"}
      badge={inquiry && <StatusBadge status={inquiry.status} />}
      subtitle={inquiry ? `${displayKindLabel(inquiry.kind)} · received ${formatDateTime(inquiry.createdAt)}` : undefined}
    >
      {loading ? (
        <LoadingArea label="Loading inquiry" className="min-h-64" />
      ) : !inquiry ? (
        <EmptyState icon="inbox" title="Inquiry not in this view" description="Clear the filters or search by the guest's name or email." />
      ) : (
        <InquiryBody key={inquiry.id} inquiry={inquiry} />
      )}
    </Drawer>
  );
}

function InquiryBody({ inquiry }: { inquiry: InquiryItem }) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState(inquiry.adminNotes ?? "");
  const noteFlash = useFeedbackFlash();
  const update = useMutation({
    mutationFn: (patch: InquiryPatch) =>
      api(`/api/admin/inquiries/${encodeURIComponent(inquiry.id)}`, { method: "PATCH", body: patch }),
    onSuccess: async (_res, patch) => {
      toast.success(
        patch.status
          ? `${inquiry.name} marked ${getStatusMeta(patch.status).label.toLowerCase()}`
          : `Team note saved on ${inquiry.name}'s inquiry`
      );
      await Promise.all([invalidateInquiryDomain(queryClient), invalidateCustomerViews(queryClient)]);
      if (patch.adminNotes !== undefined) noteFlash.succeed();
    },
    onError: (err, patch) => {
      if (patch.adminNotes !== undefined) noteFlash.fail();
      toastError(
        patch.status ? `Couldn't move ${inquiry.name}'s inquiry` : "Couldn't save the team note",
        err,
        { state: patch.status ? `It's still ${getStatusMeta(inquiry.status).label.toLowerCase()}.` : "Your text is still in the box." }
      );
    },
  });
  // Show the stage being saved straight away, and keep the rest of the group still until it lands.
  const stage = update.isPending && update.variables?.status ? update.variables.status : inquiry.status;

  const payload = Object.entries(inquiry.payload ?? {});

  return (
    <div className="space-y-3">
      <DrawerSection title="Stage">
        <SegmentedControl
          label="Inquiry stage"
          options={INQUIRY_STATUSES.map((s) => ({ value: s, label: getStatusMeta(s).label }))}
          value={stage}
          disabled={update.isPending}
          onChange={(status) => update.mutate({ status })}
          className="flex-wrap"
        />
      </DrawerSection>

      <DrawerSection title="Contact" action={inquiry.email && <CustomerLink email={inquiry.email} label="Customer profile" />}>
        <DetailList
          items={[
            { label: "Interested in", value: inquiryInterest(inquiry), wide: true },
            {
              label: "Phone",
              value: inquiry.phone ? (
                <span className="flex flex-wrap items-center gap-x-3">
                  <a href={`tel:${inquiry.phone}`} className="oxd-num hover:underline">
                    {inquiry.phone}
                  </a>
                  <a
                    href={whatsappHref(inquiry.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    WhatsApp
                  </a>
                </span>
              ) : (
                "Not given"
              ),
            },
            {
              label: "Email",
              value: inquiry.email ? (
                <a href={`mailto:${inquiry.email}`} className="hover:underline">
                  {inquiry.email}
                </a>
              ) : (
                "Not given"
              ),
            },
            { label: "Came from", value: <CameFromLine from={inquiry.cameFrom} />, wide: true },
            ...(inquiry.referralCode
              ? [{ label: "Referred by scout", value: <Badge tone="accent">{inquiry.referralCode}</Badge> }]
              : []),
          ]}
        />
      </DrawerSection>

      {payload.length > 0 && (
        <DrawerSection title="What they told us">
          <DetailList items={payload.map(([k, v]) => ({ label: humanize(k.replace(/([a-z])([A-Z])/g, "$1_$2")), value: payloadValue(v) }))} />
        </DrawerSection>
      )}

      <DrawerSection title="Itinerary">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-stone-600">Plan their days and send a link they can accept.</p>
          <ButtonLink href={`/admin/itineraries?inquiry=${encodeURIComponent(inquiry.id)}`} variant="secondary" size="sm" icon="route">
            Build an itinerary
          </ButtonLink>
        </div>
      </DrawerSection>

      <DrawerSection title="Team notes">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!update.isPending) update.mutate({ adminNotes: notes });
          }}
          className="space-y-2"
        >
          <Field label="Notes" hint="Call outcomes, follow-up dates. Only staff can see this.">
            {(control) => <Textarea {...control} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />}
          </Field>
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              loading={update.isPending && update.variables?.adminNotes !== undefined}
              done={noteFlash.done}
              failed={noteFlash.failed}
              disabled={notes === (inquiry.adminNotes ?? "") && !noteFlash.done}
            >
              Save note
            </Button>
          </div>
        </form>
      </DrawerSection>
    </div>
  );
}
