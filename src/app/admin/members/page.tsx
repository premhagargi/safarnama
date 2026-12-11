"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { InvitationDrawer } from "@/components/admin/members/InvitationDrawer";
import { AcceptInvitationModal } from "@/components/admin/members/AcceptInvitationModal";
import { DeclineInvitationModal } from "@/components/admin/members/DeclineInvitationModal";
import type { ClubInvitation } from "@/components/admin/members/types";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";

export default function AdminMembersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeInvitation, setActiveInvitation] = useState<ClubInvitation | null>(null);
  const [acceptingInv, setAcceptingInv] = useState<ClubInvitation | null>(null);
  const [decliningInv, setDecliningInv] = useState<ClubInvitation | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["admin", "club-invitations", statusFilter],
    queryFn: async () => {
      const q = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      return await api<{ invitations: ClubInvitation[]; total: number }>(
        `/api/admin/club/invitations${q}`
      );
    },
    placeholderData: keepPreviousData,
  });

  const invitations = useMemo(() => data?.invitations ?? [], [data]);

  const filteredInvitations = useMemo(() => {
    if (!searchQuery.trim()) return invitations;
    const q = searchQuery.toLowerCase();
    return invitations.filter(
      (inv) =>
        inv.name.toLowerCase().includes(q) ||
        (inv.phone && inv.phone.toLowerCase().includes(q)) ||
        (inv.email && inv.email.toLowerCase().includes(q)) ||
        inv.city.toLowerCase().includes(q) ||
        inv.wishlist.toLowerCase().includes(q) ||
        (inv.passSerial && inv.passSerial.toLowerCase().includes(q))
    );
  }, [invitations, searchQuery]);

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Status",
      value: statusFilter,
      onChange: (val) => setStatusFilter(val),
      options: [
        { label: "New Requests", value: "NEW" },
        { label: "Contacted", value: "CONTACTED" },
        { label: "Approved", value: "APPROVED" },
        { label: "Declined", value: "DECLINED" },
      ],
    },
  ];

  const columns: Column<ClubInvitation>[] = [
    {
      key: "name",
      header: "Applicant profile",
      sortable: true,
      render: (inv) => (
        <div>
          <p className="font-semibold text-slate-900">{inv.name}</p>
          <span className="inline-block mt-0.5 rounded-[var(--radius-control)] bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">
            Cohort Batch Nº 001
          </span>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Contact channels",
      render: (inv) => {
        const cleanPhone = (inv.phone || "").replace(/[^0-9]/g, "");
        return (
          <div className="space-y-0.5">
            {inv.phone && (
              <div className="flex items-center gap-2">
                <span className="text-slate-900 font-medium">{inv.phone}</span>
                <a
                  href={`https://wa.me/${cleanPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-0.5 text-[0.6875rem] font-semibold text-emerald-700 hover:underline"
                >
                  <span>WhatsApp</span>
                  <Icon name="arrow" size={11} strokeWidth={2} />
                </a>
              </div>
            )}
            {inv.email ? (
              <a
                href={`mailto:${inv.email}`}
                onClick={(e) => e.stopPropagation()}
                className="block text-brand-crimson hover:underline truncate max-w-[200px]"
              >
                {inv.email}
              </a>
            ) : (
              <span className="text-slate-400 italic text-[0.6875rem]">No email provided</span>
            )}
          </div>
        );
      },
    },
    {
      key: "wishlist",
      header: "Origin & wishlist",
      sortable: true,
      render: (inv) => (
        <div>
          <p className="font-medium text-slate-900 truncate max-w-[200px]">{inv.wishlist}</p>
          <p className="text-[0.6875rem] text-slate-500">
            City: <span className="font-medium text-slate-700 capitalize">{inv.city}</span>
            {inv.travelStyle ? ` · ${inv.travelStyle}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & pass",
      sortable: true,
      render: (inv) => (
        <div>
          <StatusBadge status={inv.status} />
          {inv.passSerial && (
            <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-semibold text-brand-crimson mt-1">
              {inv.passSerial}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "Date",
      sortable: true,
      render: (inv) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(inv.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (inv) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {inv.status !== "APPROVED" ? (
            <>
              <button
                type="button"
                onClick={() => setAcceptingInv(inv)}
                className="rounded-[var(--radius-control)] bg-brand-crimson px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep shadow-2xs transition-colors cursor-pointer"
              >
                Accept &amp; Send Pass
              </button>
              {inv.status !== "DECLINED" && (
                <button
                  type="button"
                  onClick={() => setDecliningInv(inv)}
                  className="rounded-[var(--radius-control)] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-red-700 transition-colors cursor-pointer"
                >
                  Decline
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAcceptingInv(inv)}
              className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-slate-200 bg-white px-2.5 py-1 text-[0.6875rem] font-medium text-slate-700 hover:bg-slate-50 hover:text-brand-crimson cursor-pointer"
            >
              <Icon name="mail" size={12} strokeWidth={2} />
              <span>Resend Pass</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  const errorMessage = error instanceof Error ? error.message : null;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Club Invitations</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review private club requests, issue member passes, and resend welcome confirmations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/members/lookup"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
          >
            <Icon name="search" size={14} strokeWidth={2} />
            <span>Member Lookup</span>
          </Link>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60 cursor-pointer"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by name, phone, email, destination, pass serial…"
        filters={filterOptions}
        onResetFilters={() => {
          setSearchQuery("");
          setStatusFilter("all");
        }}
      />

      {errorMessage ? (
        <div className="rounded-[var(--radius-modal)] border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700">
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 text-xs font-semibold underline hover:text-red-900 cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : (
        <CrmDataTable
          columns={columns}
          data={filteredInvitations}
          keyField="id"
          isLoading={isLoading}
          emptyMessage="No club invitations found."
          onRowClick={(inv) => setActiveInvitation(inv)}
        />
      )}

      <InvitationDrawer
        invitation={activeInvitation}
        onClose={() => setActiveInvitation(null)}
        onAccept={(inv) => setAcceptingInv(inv)}
        onDecline={(inv) => setDecliningInv(inv)}
      />

      <AcceptInvitationModal
        invitation={acceptingInv}
        onClose={() => setAcceptingInv(null)}
        onAccepted={async ({ passSerial, emailSent, targetEmail }) => {
          toast.success("Club Invitation Approved", {
            description: `Pass: ${passSerial}${emailSent ? ` · Official confirmation email sent to ${targetEmail}` : ""}`,
          });
          setActiveInvitation(null);
          await queryClient.invalidateQueries({ queryKey: ["admin", "club-invitations"] });
        }}
      />

      <DeclineInvitationModal
        invitation={decliningInv}
        onClose={() => setDecliningInv(null)}
        onDeclined={async (inv) => {
          toast.success("Invitation Request Declined", {
            description: `Candidate ${inv.name} was marked as declined in the ledger.`,
          });
          setActiveInvitation(null);
          await queryClient.invalidateQueries({ queryKey: ["admin", "club-invitations"] });
        }}
      />
    </div>
  );
}
