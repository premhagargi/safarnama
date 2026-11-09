"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/client-api";
import { toast } from "sonner";

interface MemberRecord {
  found: boolean;
  firstName?: string;
  tier?: string;
  memberNumber?: string;
  credits?: string;
  completedTrips?: number;
  statusLabel?: string;
  perks?: string[];
  message?: string;
  error?: string;
}

interface ClubInvitation {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  normalizedPhone: string | null;
  status: "NEW" | "CONTACTED" | "APPROVED" | "DECLINED" | "ARCHIVED";
  city: string;
  wishlist: string;
  travelStyle: string | null;
  source: string;
  adminNotes: string | null;
  passSerial: string | null;
  createdAt: string;
}

export default function AdminMembersPage() {
  const [activeTab, setActiveTab] = useState<"invitations" | "lookup">("invitations");

  // ── Invitations state ──────────────────────────────────────────
  const [invitations, setInvitations] = useState<ClubInvitation[]>([]);
  const [loadingInvitations, setLoadingInvitations] = useState(true);
  const [invitationError, setInvitationError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal for accepting invitation
  const [acceptingInv, setAcceptingInv] = useState<ClubInvitation | null>(null);
  const [targetEmail, setTargetEmail] = useState("");
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [isSubmittingAccept, setIsSubmittingAccept] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // ── Phone lookup state ────────────────────────────────────────
  const [phone, setPhone] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<MemberRecord | null>(null);

  const loadInvitations = useCallback(async () => {
    setLoadingInvitations(true);
    setInvitationError(null);
    try {
      const q = statusFilter !== "ALL" ? `?status=${statusFilter}` : "";
      const res = await api<{ invitations: ClubInvitation[]; total: number }>(`/api/admin/club/invitations${q}`);
      setInvitations(res.invitations || []);
    } catch (e: any) {
      setInvitationError(e.message || "Failed to load club invitations.");
    } finally {
      setLoadingInvitations(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (activeTab === "invitations") {
      loadInvitations();
    }
  }, [activeTab, loadInvitations]);

  const handleOpenAcceptModal = (inv: ClubInvitation) => {
    setAcceptingInv(inv);
    setTargetEmail(inv.email || "");
    setSendWelcomeEmail(true);
    setActionFeedback(null);
  };

  const handleConfirmAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptingInv) return;

    setIsSubmittingAccept(true);
    try {
      const res = await api<{ success: boolean; passSerial: string; emailSent: boolean }>(
        `/api/admin/club/invitations/${acceptingInv.id}/accept`,
        {
          method: "POST",
          body: {
            email: targetEmail.trim() || undefined,
            sendEmail: sendWelcomeEmail,
          },
        }
      );

      setActionFeedback({
        type: "success",
        message: `Invitation approved! Pass: ${res.passSerial}${res.emailSent ? ` · Confirmation email dispatched with logo to ${targetEmail}` : ""}`,
      });
      toast.success("Club Invitation Approved", {
        description: `Pass: ${res.passSerial}${res.emailSent ? ` · Official confirmation email sent to ${targetEmail}` : ""}`,
      });
      setAcceptingInv(null);
      await loadInvitations();
    } catch (err: any) {
      setActionFeedback({
        type: "error",
        message: err.message || "Failed to accept invitation.",
      });
      toast.error("Invitation Approval Failed", {
        description: err.message || "Failed to accept invitation.",
      });
    } finally {
      setIsSubmittingAccept(false);
    }
  };

  const handleDeclineInvitation = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to decline the invitation request from ${name}?`)) return;

    try {
      await api(`/api/admin/club/invitations/${id}/decline`, { method: "POST" });
      setActionFeedback({
        type: "success",
        message: `Invitation request from ${name} was marked as declined.`,
      });
      toast.success("Invitation Request Declined", {
        description: `Candidate ${name} was marked as declined in the ledger.`,
      });
      await loadInvitations();
    } catch (err: any) {
      setActionFeedback({
        type: "error",
        message: err.message || "Failed to decline invitation.",
      });
      toast.error("Action Failed", {
        description: err.message || "Failed to decline invitation.",
      });
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;

    setLookupLoading(true);
    setLookupResult(null);

    try {
      const res = await fetch("/api/club/status/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await res.json();
      setLookupResult(data);
    } catch {
      setLookupResult({
        found: false,
        error: "Failed to query the membership ledger.",
      });
    } finally {
      setLookupLoading(false);
    }
  };

  const filteredInvitations = invitations.filter((inv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      inv.name.toLowerCase().includes(q) ||
      (inv.phone && inv.phone.toLowerCase().includes(q)) ||
      (inv.email && inv.email.toLowerCase().includes(q)) ||
      inv.city.toLowerCase().includes(q) ||
      inv.wishlist.toLowerCase().includes(q) ||
      (inv.passSerial && inv.passSerial.toLowerCase().includes(q))
    );
  });

  const pendingCount = invitations.filter((i) => i.status === "NEW" || i.status === "CONTACTED").length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Members & Ledger 360</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage incoming Private Club invitations, auto-dispatch branded luxury passes, and inspect member credit balances.
          </p>
        </div>

        {/* Global Feedback notification */}
        {actionFeedback && (
          <div
            className={`rounded-lg px-3.5 py-2 text-xs font-medium border flex items-center gap-2 ${
              actionFeedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            <span>{actionFeedback.type === "success" ? "✓" : "⚠"}</span>
            <span>{actionFeedback.message}</span>
            <button
              onClick={() => setActionFeedback(null)}
              className="ml-2 text-slate-400 hover:text-slate-600 font-bold"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("invitations")}
          className={`flex items-center gap-2 pb-3 px-2 text-xs font-semibold transition-colors relative ${
            activeTab === "invitations"
              ? "text-indigo-600 border-b-2 border-indigo-600"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Requested Club Invitations</span>
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-500 text-white text-[0.625rem] font-bold px-1.5 py-0.2">
              {pendingCount} new
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lookup")}
          className={`flex items-center gap-2 pb-3 px-2 text-xs font-semibold transition-colors relative ${
            activeTab === "lookup"
              ? "text-indigo-600 border-b-2 border-indigo-600"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Member Phone & Ledger Lookup</span>
        </button>
      </div>

      {/* ── TAB 1: REQUESTED CLUB INVITATIONS ── */}
      {activeTab === "invitations" && (
        <div className="space-y-4">
          {/* Controls bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <input
                type="text"
                placeholder="Search by name, phone, email, destination..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-800 outline-none focus:border-indigo-600"
              >
                <option value="ALL">All Inquiries</option>
                <option value="NEW">New Requests</option>
                <option value="CONTACTED">Contacted</option>
                <option value="APPROVED">Approved / Accepted</option>
                <option value="DECLINED">Declined</option>
              </select>

              <button
                type="button"
                onClick={loadInvitations}
                disabled={loadingInvitations}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {loadingInvitations ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>
          </div>

          {/* Invitations Table / List */}
          {loadingInvitations && invitations.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-slate-200 bg-white">
              <Spinner size={24} className="text-indigo-600" />
            </div>
          ) : invitationError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-700">
              <p>{invitationError}</p>
              <button
                onClick={loadInvitations}
                className="mt-2 text-xs font-bold underline hover:text-rose-900"
              >
                Try Again
              </button>
            </div>
          ) : filteredInvitations.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500 text-xs">
              <p className="font-medium text-slate-700 text-sm">No club invitations found</p>
              <p className="mt-1 text-slate-400">
                Invitations submitted from the public Club Desk or private invitation stations will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/75 text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Applicant Profile</th>
                      <th className="py-3 px-4">Contact Channels</th>
                      <th className="py-3 px-4">Origin & Wishlist</th>
                      <th className="py-3 px-4">Status & Pass</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredInvitations.map((inv) => {
                      const cleanPhone = (inv.phone || "").replace(/[^0-9]/g, "");
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 text-sm">{inv.name}</p>
                            <span className="inline-block mt-0.5 rounded bg-indigo-50 px-1.5 py-0.2 font-mono text-[0.625rem] font-bold text-indigo-700 uppercase">
                              Cohort Batch Nº 001
                            </span>
                          </td>
                          <td className="py-3 px-4 space-y-1">
                            {inv.phone && (
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-slate-900 font-medium">{inv.phone}</span>
                                <a
                                  href={`https://wa.me/${cleanPhone}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[0.6875rem] font-bold text-emerald-600 hover:text-emerald-700"
                                >
                                  WhatsApp →
                                </a>
                              </div>
                            )}
                            {inv.email ? (
                              <a
                                href={`mailto:${inv.email}`}
                                className="block text-indigo-600 hover:underline truncate max-w-[200px]"
                              >
                                {inv.email}
                              </a>
                            ) : (
                              <span className="text-slate-400 italic text-[0.6875rem]">No email provided</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900 truncate max-w-[200px]">{inv.wishlist}</p>
                            <p className="text-[0.6875rem] text-slate-500">
                              City: <span className="font-medium text-slate-700 uppercase">{inv.city}</span>
                              {inv.travelStyle && ` · ${inv.travelStyle}`}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            {inv.status === "APPROVED" ? (
                              <div>
                                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[0.6875rem] font-bold text-emerald-700 uppercase font-mono">
                                  Approved
                                </span>
                                {inv.passSerial && (
                                  <p className="font-mono text-[0.6875rem] font-semibold text-indigo-600 mt-1">
                                    {inv.passSerial}
                                  </p>
                                )}
                              </div>
                            ) : inv.status === "DECLINED" ? (
                              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[0.6875rem] font-bold text-rose-700 uppercase">
                                Declined
                              </span>
                            ) : (
                              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[0.6875rem] font-bold text-amber-700 uppercase">
                                {inv.status}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[0.6875rem] text-slate-500">
                            {new Date(inv.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {inv.status !== "APPROVED" ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAcceptModal(inv)}
                                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-2xs transition-colors"
                                  >
                                    Accept & Send Pass
                                  </button>
                                  {inv.status !== "DECLINED" && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeclineInvitation(inv.id, inv.name)}
                                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-rose-600 transition-colors"
                                    >
                                      Decline
                                    </button>
                                  )}
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenAcceptModal(inv)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[0.6875rem] font-medium text-slate-600 hover:bg-slate-50 hover:text-indigo-600"
                                >
                                  Resend Pass ✉
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Accept / Dispatch Modal */}
          {acceptingInv && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
              <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-indigo-600 font-mono">
                      Batch Nº 001 · Private Access
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      Accept Club Invitation
                    </h3>
                  </div>
                  <button
                    onClick={() => setAcceptingInv(null)}
                    className="text-slate-400 hover:text-slate-600 font-bold text-lg"
                  >
                    ×
                  </button>
                </div>

                <form onSubmit={handleConfirmAccept} className="mt-4 space-y-4">
                  <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100 text-xs space-y-1">
                    <p className="font-semibold text-slate-900">{acceptingInv.name}</p>
                    <p className="text-slate-500 font-mono">{acceptingInv.phone || "No phone provided"}</p>
                    <p className="text-slate-600">
                      Destination: <span className="font-medium">{acceptingInv.wishlist}</span>
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 block">
                      Member Confirmation Email
                    </label>
                    <input
                      type="email"
                      required={sendWelcomeEmail}
                      placeholder="e.g. member@example.com"
                      value={targetEmail}
                      onChange={(e) => setTargetEmail(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                    />
                    <p className="text-[0.6875rem] text-slate-400">
                      The official luxury acceptance confirmation will be dispatched here.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg bg-indigo-50/60 p-3 border border-indigo-100/60">
                    <input
                      type="checkbox"
                      id="sendEmailCheck"
                      checked={sendWelcomeEmail}
                      onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                      className="h-4 w-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500"
                    />
                    <label htmlFor="sendEmailCheck" className="text-xs text-indigo-950 font-medium">
                      Auto-send branded luxury welcome email with official logo and ₹5,000 credit pass
                    </label>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setAcceptingInv(null)}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingAccept}
                      className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-xs"
                    >
                      {isSubmittingAccept ? <Spinner size={14} className="text-white" /> : "Confirm & Issue Pass"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: MEMBER PHONE & LEDGER LOOKUP ── */}
      {activeTab === "lookup" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs max-w-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
              Member Phone Lookup
            </h3>

            <form onSubmit={handleLookup} className="flex gap-2.5">
              <input
                type="tel"
                required
                placeholder="e.g. +91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:bg-white font-mono"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-xs"
              >
                {lookupLoading ? <Spinner size={14} className="text-white" /> : "Verify"}
              </button>
            </form>

            <p className="mt-2 text-[0.6875rem] text-slate-400">
              Matches any traveller with confirmed bookings, approved club invitations, or registered Founding Cohort profiles.
            </p>
          </div>

          {lookupResult && (
            <div className="max-w-xl">
              {lookupResult.found ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md space-y-5">
                  <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                    <div>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[0.6875rem] font-bold text-emerald-700 uppercase font-mono">
                        {lookupResult.statusLabel || "Verified Member"}
                      </span>
                      <h3 className="mt-2 text-xl font-bold text-slate-900">
                        {lookupResult.firstName}&rsquo;s Member File
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="text-[0.6875rem] text-slate-400 uppercase tracking-wider font-mono block">
                        Member ID
                      </span>
                      <span className="font-[family-name:var(--font-mono)] text-base font-bold text-indigo-600">
                        {lookupResult.memberNumber}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-100">
                    <div>
                      <span className="text-[0.6875rem] text-slate-400 uppercase font-mono block">
                        Active Journey Credit
                      </span>
                      <span className="text-xl font-bold text-slate-900 font-mono mt-0.5 block">
                        {lookupResult.credits}
                      </span>
                    </div>
                    <div>
                      <span className="text-[0.6875rem] text-slate-400 uppercase font-mono block">
                        Completed Journeys
                      </span>
                      <span className="text-xl font-bold text-slate-900 font-mono mt-0.5 block">
                        {lookupResult.completedTrips ?? 0}
                      </span>
                    </div>
                  </div>

                  {lookupResult.perks && lookupResult.perks.length > 0 && (
                    <div>
                      <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Active Member Perks
                      </h4>
                      <ul className="space-y-1.5">
                        {lookupResult.perks.map((p, i) => (
                          <li key={i} className="flex items-center gap-2 text-xs text-slate-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500 text-xs">
                  <p>{lookupResult.message || lookupResult.error || "No membership record found for this number."}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
