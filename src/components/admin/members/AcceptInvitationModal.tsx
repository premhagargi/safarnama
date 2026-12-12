"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { errorMessage } from "@/lib/admin/ui/errors";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Checkbox, Field, Input } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import type { ClubInvitation } from "./types";

export type AcceptResult = { passSerial: string; emailSent: boolean; targetEmail: string };

export function AcceptInvitationModal({
  invitation,
  onClose,
  onAccepted,
}: {
  invitation: ClubInvitation | null;
  onClose: () => void;
  onAccepted: (result: AcceptResult) => Promise<void> | void;
}) {
  if (!invitation) return null;
  return <AcceptDialog key={invitation.id} invitation={invitation} onClose={onClose} onAccepted={onAccepted} />;
}

function AcceptDialog({
  invitation,
  onClose,
  onAccepted,
}: {
  invitation: ClubInvitation;
  onClose: () => void;
  onAccepted: (result: AcceptResult) => Promise<void> | void;
}) {
  const [email, setEmail] = useState(invitation.email ?? "");
  const [sendEmail, setSendEmail] = useState(true);
  const resend = invitation.status === "APPROVED";

  const accept = useMutation({
    mutationFn: () =>
      api<{ passSerial: string; emailSent: boolean }>(`/api/admin/club/invitations/${encodeURIComponent(invitation.id)}/accept`, {
        method: "POST",
        body: { email: email.trim() || undefined, sendEmail },
      }),
    onSuccess: async (res) => {
      await onAccepted({ passSerial: res.passSerial, emailSent: res.emailSent, targetEmail: email.trim() });
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    accept.mutate();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={resend ? "Resend club pass" : "Accept into the club"}
      description={`${invitation.name}${invitation.wishlist ? ` · wants ${invitation.wishlist}` : ""}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={accept.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="accept-invitation" variant="primary" loading={accept.isPending}>
            {resend ? "Resend pass" : "Accept and issue pass"}
          </Button>
        </>
      }
    >
      <form id="accept-invitation" onSubmit={submit} className="space-y-4">
        {accept.isError && <Callout tone="danger">{errorMessage(accept.error, "The invitation wasn't accepted.")}</Callout>}
        <Field label="Member's email" hint="The welcome email and pass go here." optional={!sendEmail}>
          {(control) => (
            <Input
              {...control}
              data-autofocus
              type="email"
              required={sendEmail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@example.com"
            />
          )}
        </Field>
        <Checkbox
          label="Email the welcome pack"
          description="Includes the member pass and the ₹5,000 travel credit."
          checked={sendEmail}
          onChange={(e) => setSendEmail(e.target.checked)}
        />
      </form>
    </Modal>
  );
}
