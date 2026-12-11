"use client";

import React from "react";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { Icon } from "@/components/ui/Icon";
import type { ClubInvitation } from "./types";

interface InvitationDrawerProps {
  invitation: ClubInvitation | null;
  onClose: () => void;
  onAccept: (inv: ClubInvitation) => void;
  onDecline: (inv: ClubInvitation) => void;
}

export function InvitationDrawer({
  invitation,
  onClose,
  onAccept,
  onDecline,
}: InvitationDrawerProps) {
  return (
    <CrmSlideOver
      isOpen={Boolean(invitation)}
      onClose={onClose}
      title={invitation?.name || "Invitation Request"}
      subtitle={invitation?.city ? `Origin city: ${invitation.city}` : undefined}
      badge={invitation?.status ? <StatusBadge status={invitation.status} /> : undefined}
      footer={
        invitation ? (
          <div className="flex flex-wrap items-center gap-2">
            {invitation.status !== "APPROVED" ? (
              <>
                <button
                  type="button"
                  onClick={() => onAccept(invitation)}
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep shadow-xs cursor-pointer"
                >
                  <Icon name="check" size={14} strokeWidth={2} />
                  <span>Accept &amp; Send Pass</span>
                </button>
                {invitation.status !== "DECLINED" && (
                  <button
                    type="button"
                    onClick={() => onDecline(invitation)}
                    className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    Decline
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onAccept(invitation)}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Icon name="mail" size={14} strokeWidth={2} />
                <span>Resend Pass</span>
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {invitation && (
        <div className="space-y-6 text-xs text-slate-700">
          {invitation.passSerial && (
            <div className="rounded-[var(--radius-modal)] border border-emerald-200 bg-emerald-50/70 p-4 flex items-center justify-between">
              <div>
                <span className="text-[0.6875rem] text-emerald-700 font-medium block">
                  Issued Pass Serial
                </span>
                <p className="font-[family-name:var(--font-mono)] text-sm font-bold text-emerald-900 mt-0.5">
                  {invitation.passSerial}
                </p>
              </div>
              <StatusBadge status="APPROVED" />
            </div>
          )}

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-slate-500">Contact information</h4>
            <div className="grid grid-cols-2 gap-4 rounded-[var(--radius-modal)] border border-slate-200 p-4">
              <div>
                <span className="text-[0.6875rem] text-slate-400 block">Applicant</span>
                <p className="font-semibold text-slate-900 text-sm mt-0.5">{invitation.name}</p>
              </div>
              <div>
                <span className="text-[0.6875rem] text-slate-400 block">Phone</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {invitation.phone || "Not given"}
                </p>
                {invitation.phone && (
                  <a
                    href={`https://wa.me/${invitation.phone.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-1 text-[0.6875rem] font-semibold text-emerald-700 hover:underline"
                  >
                    <span>Open WhatsApp</span>
                    <Icon name="external" size={11} strokeWidth={2} />
                  </a>
                )}
              </div>
              <div className="col-span-2">
                <span className="text-[0.6875rem] text-slate-400 block">Email address</span>
                {invitation.email ? (
                  <a
                    href={`mailto:${invitation.email}`}
                    className="font-medium text-brand-crimson hover:underline mt-0.5 block"
                  >
                    {invitation.email}
                  </a>
                ) : (
                  <span className="text-slate-400 italic">No email provided</span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-slate-500">Preferences &amp; cohort</h4>
            <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50/50 p-4 space-y-2">
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Wishlist / circuit</span>
                <span className="font-semibold text-slate-900">{invitation.wishlist}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Origin city</span>
                <span className="font-medium text-slate-900 capitalize">{invitation.city}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Travel style</span>
                <span className="font-medium text-slate-900">{invitation.travelStyle || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted</span>
                <span className="font-medium text-slate-900">
                  {new Date(invitation.createdAt).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </CrmSlideOver>
  );
}
