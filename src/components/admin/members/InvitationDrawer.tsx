"use client";

import { formatDateTime } from "@/lib/admin/ui/format";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { DetailList, DrawerSection } from "@/components/admin/ui/DetailList";
import { ContactActions } from "@/components/admin/ui/ContactActions";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";
import type { ClubInvitation } from "./types";

export function InvitationDrawer({
  invitation,
  onClose,
  onAccept,
  onDecline,
}: {
  invitation: ClubInvitation | null;
  onClose: () => void;
  onAccept: (invitation: ClubInvitation) => void;
  onDecline: (invitation: ClubInvitation) => void;
}) {
  return (
    <Drawer
      open={Boolean(invitation)}
      onClose={onClose}
      title={invitation?.name ?? "Club request"}
      badge={invitation && <StatusBadge status={invitation.status} />}
      subtitle={invitation && `Requested ${formatDateTime(invitation.createdAt)}`}
      footer={
        invitation && (
          <>
            {invitation.status !== "APPROVED" && invitation.status !== "DECLINED" && (
              <Button variant="danger-soft" onClick={() => onDecline(invitation)}>
                Decline
              </Button>
            )}
            <Button variant="primary" icon={invitation.status === "APPROVED" ? "mail" : "check"} onClick={() => onAccept(invitation)}>
              {invitation.status === "APPROVED" ? "Resend pass" : "Accept and issue pass"}
            </Button>
          </>
        )
      }
    >
      {invitation && (
        <div className="space-y-3">
          {invitation.passSerial && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div>
                <p className="text-xs text-emerald-800">Member pass</p>
                <p className="oxd-num text-[15px] font-semibold text-emerald-950">{invitation.passSerial}</p>
              </div>
              <CopyButton value={invitation.passSerial} what="Pass number" />
            </div>
          )}
          <DrawerSection title="Contact" action={invitation.email && <CustomerLink email={invitation.email} />}>
            <p className="truncate text-[13px] text-stone-500">
              {[invitation.phone, invitation.email].filter(Boolean).join(" · ") || "No phone or email given"}
            </p>
            <div className="mt-3">
              <ContactActions phone={invitation.phone} email={invitation.email} />
            </div>
          </DrawerSection>
          <DrawerSection title="About them">
            <DetailList
              items={[
                { label: "Wants to go", value: invitation.wishlist || "—" },
                { label: "Home city", value: invitation.city || "—" },
                { label: "Travel style", value: invitation.travelStyle ?? "—" },
                { label: "Came from", value: invitation.source || "—" },
                ...(invitation.adminNotes ? [{ label: "Team notes", value: invitation.adminNotes, wide: true }] : []),
              ]}
            />
          </DrawerSection>
        </div>
      )}
    </Drawer>
  );
}
