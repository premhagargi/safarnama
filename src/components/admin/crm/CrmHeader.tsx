"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "@/components/ui/Icon";

interface CrmHeaderProps {
  onOpenSidebar: () => void;
  onRefreshSession?: () => void | Promise<unknown>;
}

type RefreshState = "idle" | "loading" | "done" | "error";

const ROUTE_TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  inquiries: "Inquiries & Leads",
  bookings: "Bookings & Orders",
  refunds: "Refunds & Reversals",
  scouts: "Scouts & Partners",
  members: "Club Invitations",
  "members/lookup": "Member Lookup",
  tickets: "Support Desk",
  settings: "System Settings",
  leads: "Explorer Profiles",
  campaigns: "Email Campaigns",
};

export function CrmHeader({ onOpenSidebar, onRefreshSession }: CrmHeaderProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [refreshState, setRefreshState] = useState<RefreshState>("idle");

  // Generate readable breadcrumbs
  const segments = (pathname || "/admin").split("/").filter(Boolean);
  const subPath = segments.slice(1).join("/");
  const currentTitle =
    ROUTE_TITLES[subPath] ??
    (segments.length > 1
      ? segments[1].charAt(0).toUpperCase() + segments[1].slice(1)
      : "Dashboard");

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white/90 px-4 sm:px-6 backdrop-blur-md">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-slate-200 text-slate-500 hover:bg-slate-50 lg:hidden cursor-pointer"
          aria-label="Open sidebar menu"
        >
          <Icon name="menu" size={20} strokeWidth={2} />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
          <Link href="/admin/dashboard" className="font-medium text-slate-500 hover:text-slate-800">
            Operations
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-900">{currentTitle}</span>
        </nav>
      </div>

      {/* Right Actions: Refresh, Quick Links, Live Status */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={async () => {
            if (refreshState === "loading") return;
            setRefreshState("loading");
            try {
              await Promise.all([
                onRefreshSession?.(),
                queryClient.invalidateQueries(),
              ]);
              setRefreshState("done");
            } catch {
              setRefreshState("error");
            } finally {
              setTimeout(() => setRefreshState("idle"), 1600);
            }
          }}
          disabled={refreshState === "loading"}
          title="Refresh session and current view data"
          className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          {refreshState === "done" ? (
            <Icon name="check" size={16} strokeWidth={2} className="text-emerald-600" />
          ) : refreshState === "error" ? (
            <Icon name="alert" size={16} strokeWidth={2} className="text-red-600" />
          ) : (
            <Icon
              name="refresh"
              size={16}
              strokeWidth={2}
              className={refreshState === "loading" ? "animate-spin text-brand-crimson" : ""}
            />
          )}
        </button>

        <div className="hidden sm:flex items-center gap-2 border-l border-slate-200 pl-3">
          {process.env.NODE_ENV === "production" ? (
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Production
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-amber-700">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Development
            </span>
          )}
        </div>

        <Link
          href="/"
          target="_blank"
          className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
        >
          <span>View site</span>
          <Icon name="external" size={12} strokeWidth={2} className="text-slate-400" />
        </Link>
      </div>
    </header>
  );
}
