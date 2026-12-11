"use client";

import React, { useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/lib/client-api";
import type { ClubInvitation } from "./types";

interface AcceptInvitationModalProps {
  invitation: ClubInvitation | null;
  onClose: () => void;
  onAccepted: (result: { passSerial: string; emailSent: boolean; targetEmail: string }) => Promise<void> | void;
}

export function AcceptInvitationModal({
  invitation,
  onClose,
  onAccepted,
}: AcceptInvitationModalProps) {
  const [prevInvId, setPrevInvId] = useState<string | null>(invitation?.id ?? null);
  const [targetEmail, setTargetEmail] = useState(invitation?.email || "");
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentInvId = invitation?.id ?? null;
  if (currentInvId !== prevInvId) {
    setPrevInvId(currentInvId);
    setTargetEmail(invitation?.email || "");
    setSendWelcomeEmail(true);
    setError(null);
  }

  if (!invitation) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await api<{ success: boolean; passSerial: string; emailSent: boolean }>(
        `/api/admin/club/invitations/${invitation.id}/accept`,
        {
          method: "POST",
          body: {
            email: targetEmail.trim() || undefined,
            sendEmail: sendWelcomeEmail,
          },
        }
      );
      await onAccepted({
        passSerial: res.passSerial,
        emailSent: res.emailSent,
        targetEmail: targetEmail.trim(),
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to accept invitation.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <span className="text-xs font-semibold text-brand-crimson">
              Batch Nº 001 · Private Access
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              {invitation.status === "APPROVED" ? "Resend Club Pass" : "Accept Club Invitation"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <Icon name="close" size={16} strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="mt-4 space-y-4">
          <div className="rounded-[var(--radius-control)] bg-slate-50 p-3.5 border border-slate-100 text-xs space-y-1">
            <p className="font-semibold text-slate-900">{invitation.name}</p>
            <p className="text-slate-500">{invitation.phone || "No phone provided"}</p>
            <p className="text-slate-600">
              Destination: <span className="font-medium">{invitation.wishlist}</span>
            </p>
          </div>

          {error && (
            <div className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 block">
              Member confirmation email
            </label>
            <input
              type="email"
              required={sendWelcomeEmail}
              placeholder="e.g. member@example.com"
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-input)] border border-slate-300 bg-white px-3.5 text-xs text-slate-900 outline-none focus:border-brand-crimson"
            />
            <p className="text-[0.6875rem] text-slate-400">
              The acceptance confirmation and pass will be sent to this address.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-[var(--radius-control)] bg-slate-50 p-3 border border-slate-200">
            <input
              type="checkbox"
              id="sendEmailCheck"
              checked={sendWelcomeEmail}
              onChange={(e) => setSendWelcomeEmail(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-brand-crimson"
            />
            <label htmlFor="sendEmailCheck" className="text-xs text-slate-800 font-medium cursor-pointer">
              Auto-send branded welcome email with ₹5,000 credit pass
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[var(--radius-control)] border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-4 py-2 text-xs font-semibold text-white hover:bg-brand-crimson-deep disabled:opacity-50 shadow-xs cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Spinner size={14} className="text-white" />
                  <span>Sending…</span>
                </>
              ) : (
                <span>Confirm &amp; issue pass</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
