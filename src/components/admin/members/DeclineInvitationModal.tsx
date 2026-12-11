"use client";

import React, { useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/lib/client-api";
import type { ClubInvitation } from "./types";

interface DeclineInvitationModalProps {
  invitation: ClubInvitation | null;
  onClose: () => void;
  onDeclined: (invitation: ClubInvitation) => Promise<void> | void;
}

export function DeclineInvitationModal({
  invitation,
  onClose,
  onDeclined,
}: DeclineInvitationModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!invitation) return null;

  const handleDecline = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api(`/api/admin/club/invitations/${invitation.id}/decline`, {
        method: "POST",
      });
      await onDeclined(invitation);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to decline invitation.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] bg-red-50 text-red-700 border border-red-200">
              <Icon name="alertTriangle" size={18} strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Decline Invitation</h3>
              <p className="text-xs text-slate-500">{invitation.name}</p>
            </div>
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

        <p className="text-xs text-slate-600 leading-relaxed">
          Mark the club invitation request from{" "}
          <strong className="text-slate-900">{invitation.name}</strong> as declined? No email is sent automatically.
        </p>

        {error && (
          <div className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-[var(--radius-control)] border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDecline}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 shadow-xs cursor-pointer"
          >
            {submitting && <Spinner size={14} className="text-white" />}
            <span>Confirm decline</span>
          </button>
        </div>
      </div>
    </div>
  );
}
