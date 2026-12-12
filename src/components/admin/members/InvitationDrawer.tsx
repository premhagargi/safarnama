"use client";

import { formatDateTime, whatsappHref } from "@/lib/admin/ui/format";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { DetailList, SectionTitle } from "@/components/admin/ui/DetailList";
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
        <div className="space-y-7">
          {invitation.passSerial && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div>
                <p className="text-xs text-emerald-800">Member pass</p>
                <p className="oxd-num text-[15px] font-semibold text-emerald-950">{invitation.passSerial}</p>
              </div>
              <CopyButton value={invitation.passSerial} what="Pass number" />
            </div>
          )}
          <section>
            <SectionTitle action={invitation.email && <CustomerLink email={invitation.email} label="Customer profile" />}>
              Contact
            </SectionTitle>
            <DetailList
              items={[
                {
                  label: "Phone",
                  value: invitation.phone ? (
                    <span className="flex flex-wrap items-center gap-x-3">
                      <a href={`tel:${invitation.phone}`} className="oxd-num hover:underline">
                        {invitation.phone}
                      </a>
                      <a href={whatsappHref(invitation.phone)} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-emerald-700 hover:underline">
                        WhatsApp
                      </a>
                    </span>
                  ) : (
                    "Not given"
                  ),
                },
                {
                  label: "Email",
                  value: invitation.email ? (
                    <a href={`mailto:${invitation.email}`} className="hover:underline">
                      {invitation.email}
                    </a>
                  ) : (
                    "Not given"
                  ),
                },
              ]}
            />
          </section>
          <section>
            <SectionTitle>About them</SectionTitle>
            <DetailList
              items={[
                { label: "Wants to go", value: invitation.wishlist || "—" },
                { label: "Home city", value: invitation.city || "—" },
                { label: "Travel style", value: invitation.travelStyle ?? "—" },
                { label: "Came from", value: invitation.source || "—" },
                ...(invitation.adminNotes ? [{ label: "Team notes", value: invitation.adminNotes, wide: true }] : []),
              ]}
            />
          </section>
        </div>
      )}
    </Drawer>
  );
}
