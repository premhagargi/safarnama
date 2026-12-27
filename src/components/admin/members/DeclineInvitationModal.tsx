"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { errorMessage } from "@/lib/admin/ui/errors";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import type { ClubInvitation } from "./types";

export function DeclineInvitationModal({
  invitation,
  onClose,
  onDeclined,
}: {
  invitation: ClubInvitation | null;
  onClose: () => void;
  onDeclined: (invitation: ClubInvitation) => Promise<void> | void;
}) {
  if (!invitation) return null;
  return <DeclineDialog key={invitation.id} invitation={invitation} onClose={onClose} onDeclined={onDeclined} />;
}

function DeclineDialog({
  invitation,
  onClose,
  onDeclined,
}: {
  invitation: ClubInvitation;
  onClose: () => void;
  onDeclined: (invitation: ClubInvitation) => Promise<void> | void;
}) {
  const decline = useMutation({
    mutationFn: () => api(`/api/admin/club/invitations/${encodeURIComponent(invitation.id)}/decline`, { method: "POST" }),
    onSuccess: async () => {
      await onDeclined(invitation);
      onClose();
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      busy={decline.isPending}
      size="sm"
      tone="danger"
      title={`Decline ${invitation.name}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={decline.isPending}>
            Keep request
          </Button>
          <Button variant="danger" loading={decline.isPending} onClick={() => !decline.isPending && decline.mutate()}>
            Decline request
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-[13px] leading-relaxed text-stone-600">
          The request is marked declined. No email is sent — let them know personally if you&apos;d like to.
        </p>
        {decline.isError && (
          <Callout tone="danger" title="The request wasn't declined">
            {errorMessage(decline.error, "Try again.")}
          </Callout>
        )}
      </div>
    </Modal>
  );
}
