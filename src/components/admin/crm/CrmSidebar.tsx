"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";

interface CrmSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  adminEmail?: string;
  adminRole?: string;
  onSignOut: () => void;
  isSigningOut?: boolean;
}

interface NavItem {
  href: string;
  label: string;
  badge?: string | number;
  icon: React.ReactNode;
  exact?: boolean;
}

export function CrmSidebar({
  isOpen,
  onClose,
  adminEmail,
  adminRole,
  onSignOut,
  isSigningOut = false,
}: CrmSidebarProps) {
  const pathname = usePathname();

  const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
    {
      group: "Workspace",
      items: [
        {
          href: "/admin/dashboard",
          label: "Dashboard",
          icon: <Icon name="dashboard" size={16} strokeWidth={1.8} />,
        },
        {
          href: "/admin/inquiries",
          label: "Inquiries & Leads",
          icon: <Icon name="mail" size={16} strokeWidth={1.8} />,
        },
        {
          href: "/admin/bookings",
          label: "Bookings & Orders",
          icon: <Icon name="wallet" size={16} strokeWidth={1.8} />,
        },
        {
          href: "/admin/refunds",
          label: "Refunds & Reversals",
          icon: <Icon name="undo" size={16} strokeWidth={1.8} />,
        },
      ],
    },
    {
      group: "Network & Relations",
      items: [
        {
          href: "/admin/scouts",
          label: "Scouts & Partners",
          icon: <Icon name="users" size={16} strokeWidth={1.8} />,
        },
        {
          href: "/admin/members",
          label: "Club Invitations",
          exact: true,
          icon: <Icon name="user" size={16} strokeWidth={1.8} />,
        },
        {
          href: "/admin/members/lookup",
          label: "Member Lookup",
          icon: <Icon name="search" size={16} strokeWidth={1.8} />,
        },
      ],
    },
    {
      group: "Support & System",
      items: [
        {
          href: "/admin/tickets",
          label: "Support Desk",
          icon: <Icon name="message" size={16} strokeWidth={1.8} />,
        },
        {
          href: "/admin/settings",
          label: "System Settings",
          icon: <Icon name="settings" size={16} strokeWidth={1.8} />,
        },
      ],
    },
  ];

  const roleLabel =
    adminRole === "SUPER_ADMIN"
      ? "Super Admin"
      : adminRole === "ADMIN"
      ? "Admin"
      : adminRole || "Admin";

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <Logo tone="paper" size="sm" asLink={false} />
            <span className="rounded-[var(--radius-control)] bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-600 border border-slate-200">
              Operations
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <Icon name="close" size={16} strokeWidth={2} />
          </button>
        </div>

        {/* Navigation Modules */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <p className="px-3 text-[0.75rem] font-semibold text-slate-400">
                {grp.group}
              </p>
              <div className="mt-1 space-y-0.5">
                {grp.items.map((item) => {
                  const normalizedPath = pathname?.replace(/\/+$/, "") || "";
                  const normalizedHref = item.href.replace(/\/+$/, "");
                  const isActive = item.exact
                    ? normalizedPath === normalizedHref
                    : normalizedPath === normalizedHref ||
                      (normalizedHref === "/admin/dashboard" && normalizedPath === "/admin") ||
                      normalizedPath.startsWith(`${normalizedHref}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={`group flex items-center justify-between rounded-[var(--radius-control)] px-3 py-2 text-xs transition-colors ${
                        isActive
                          ? "bg-brand-crimson/10 text-brand-crimson font-semibold"
                          : "font-medium text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={
                            isActive
                              ? "text-brand-crimson"
                              : "text-slate-400 group-hover:text-slate-600"
                          }
                        >
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span className="rounded-[var(--radius-control)] bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-slate-600">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Profile & Sign Out Bar */}
        <div className="border-t border-slate-200 bg-slate-50/60 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="grid h-8 w-8 flex-none place-items-center rounded-full bg-brand-crimson text-xs font-bold text-white shadow-2xs">
                {(adminEmail || "A").slice(0, 1).toUpperCase()}
              </div>
              <div className="truncate">
                <p className="truncate text-xs font-semibold text-slate-800">
                  {adminEmail || "Administrator"}
                </p>
                <p className="text-[0.6875rem] font-medium text-slate-500">
                  {roleLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              disabled={isSigningOut}
              title="Sign out"
              className="grid h-8 w-8 flex-none place-items-center rounded-[var(--radius-control)] border border-slate-200 text-slate-400 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-700 disabled:opacity-50 cursor-pointer"
            >
              {isSigningOut ? (
                <Spinner size={14} className="text-slate-600" />
              ) : (
                <Icon name="logout" size={16} strokeWidth={2} />
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
