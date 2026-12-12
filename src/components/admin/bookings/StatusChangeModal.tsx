"use client";

import type { BookingStatus } from "@prisma/client";
import { holdsSeats } from "@/lib/booking-status";
import { getStatusMeta } from "@/lib/admin/status";
import { pluralize } from "@/lib/admin/ui/format";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";

export type StatusChange = {
  bookingNumber: string;
  guestName: string;
  travellers: number;
  from: BookingStatus;
  to: BookingStatus;
};

/** Short action label for a transition, used on buttons. */
export function transitionLabel(to: BookingStatus): string {
  if (to === "CONFIRMED") return "Mark confirmed";
  if (to === "COMPLETED") return "Mark trip completed";
  if (to === "CANCELLED") return "Cancel booking";
  return `Move to ${getStatusMeta(to).label.toLowerCase()}`;
}

function consequence(change: StatusChange): string {
  const seats = pluralize(change.travellers, "seat");
  switch (change.to) {
    case "CONFIRMED":
      return `Use this when payment arrived outside the gateway (e.g. bank transfer). The guest's ${seats} stay locked for them.`;
    case "COMPLETED":
      return "Marks the trip as travelled. Do this after the guest returns.";
    case "CANCELLED":
      return holdsSeats(change.from)
        ? `The ${seats} go back on sale immediately. Captured payments are not refunded automatically — issue a refund separately.`
        : "Captured payments are not refunded automatically — issue a refund separately.";
    default:
      return "";
  }
}

export function StatusChangeModal({
  change,
  pending,
  onConfirm,
  onClose,
}: {
  change: StatusChange | null;
  pending: boolean;
  onConfirm: (change: StatusChange) => void;
  onClose: () => void;
}) {
  if (!change) return null;
  const destructive = change.to === "CANCELLED";
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      tone={destructive ? "danger" : "default"}
      title={`${transitionLabel(change.to)}?`}
      description={`${change.guestName} · ${change.bookingNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            {destructive ? "Keep booking" : "Not now"}
          </Button>
          <Button variant={destructive ? "danger" : "primary"} loading={pending} onClick={() => onConfirm(change)}>
            {transitionLabel(change.to)}
          </Button>
        </>
      }
    >
      <p className="text-[13px] leading-relaxed text-stone-600">{consequence(change)}</p>
    </Modal>
  );
}
