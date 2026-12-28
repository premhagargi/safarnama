"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/admin/ui/cn";
import { Icon } from "@/components/admin/ui/Icon";
import { Button } from "@/components/admin/ui/Button";
import { useOverview } from "@/components/admin/dashboard/use-overview";
import { NAV_GROUPS, activeNavItem } from "./nav";

type SidebarProps = {
  isOpen: boolean;
  onClose: () => void;
  adminEmail: string;
  adminRole: string;
  onSignOut: () => void;
  isSigningOut: boolean;
};

/** Live counts that tell the team where customers are waiting. Hidden when the overview lacks them. */
export function useQueueCounts(): Record<string, number> {
  const { data } = useOverview();
  const service = data?.service;
  if (!service) return {};
  return {
    "/admin/tickets": service.ticketsAwaitingReply,
    "/admin/refunds": service.pendingRefunds,
  };
}

export function Sidebar({ isOpen, onClose, adminEmail, adminRole, onSignOut, isSigningOut }: SidebarProps) {
  const pathname = usePathname() ?? "/admin";
  const current = activeNavItem(pathname);
  const counts = useQueueCounts();
  const roleLabel = adminRole === "SUPER_ADMIN" ? "Super admin" : "Admin";
  const closeRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const touchStartX = useRef<number | null>(null);

  useMobileDrawer(isOpen, onClose, closeRef, asideRef);

  // Leaving the page (link, back button, command palette) closes the phone menu.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      onClose();
    }
  }, [pathname, onClose]);

  return (
    <>
      {isOpen && (
        <div className="oxd-fade-in fixed inset-0 z-40 bg-crm-scrim/30 lg:hidden" onClick={onClose} aria-hidden="true" />
      )}
      <aside
        ref={asideRef}
        aria-label="Admin navigation"
        role={isOpen ? "dialog" : undefined}
        aria-modal={isOpen || undefined}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchStartX.current;
          touchStartX.current = null;
          const end = e.changedTouches[0]?.clientX;
          // A swipe of 60px or more to the left closes the phone menu.
          if (isOpen && start !== null && end !== undefined && start - end > 60) onClose();
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 max-w-[85vw] flex-col border-r border-stone-200 bg-crm-rail transition-[transform,visibility] duration-base ease-emphasis lg:visible lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:translate-x-0",
          isOpen ? "visible translate-x-0 shadow-2xl" : "invisible -translate-x-full"
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Link href="/admin/dashboard" className="flex items-center gap-2 rounded-md" onClick={onClose}>
            <Logo tone="paper" size="sm" asLink={false} priority className="oxd-only-light" />
            <Logo tone="night" size="sm" asLink={false} priority className="oxd-only-dark" />
            <span className="sr-only">One X Destiny operations</span>
          </Link>
          <Button ref={closeRef} variant="ghost" size="md" icon="close" onClick={onClose} aria-label="Close menu" className="lg:hidden" />
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4 pt-2">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-stone-500">{group.label}</p>
              <ul className="space-y-px">
                {group.items.map((item) => {
                  const active = item.href === current?.href;
                  const count = counts[item.href];
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition-colors lg:h-8 lg:text-[13px]",
                          active
                            ? "bg-white font-medium text-stone-900 shadow-[0_1px_2px_rgb(28_25_23/0.06)] ring-1 ring-stone-200"
                            : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                        )}
                      >
                        <Icon
                          name={item.icon}
                          size={16}
                          filled={active}
                          className={active ? "text-brand-crimson" : "text-stone-500 group-hover:text-stone-700"}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {count !== undefined && count > 0 && (
                          <span
                            className="oxd-num rounded-md bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-900"
                            aria-label={`${count} waiting`}
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-stone-200 p-3">
          <div className="flex items-center gap-2.5">
            <div
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-900 text-xs font-semibold text-white"
              aria-hidden="true"
            >
              {adminEmail.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-stone-900">{adminEmail}</p>
              <p className="text-xs text-stone-500">{roleLabel}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon="logout"
              loading={isSigningOut}
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
            />
          </div>
        </div>
      </aside>
    </>
  );
}

/**
 * Phone behaviour for the slide-in menu: Escape closes it, the page behind
 * stops scrolling, focus moves into the menu and goes back to the Menu
 * button when it closes. Desktop (lg and up) shows the menu inline, so this
 * only acts while the menu is open.
 */
function useMobileDrawer(
  isOpen: boolean,
  onClose: () => void,
  focusTarget: React.RefObject<HTMLButtonElement | null>,
  panel: React.RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    focusTarget.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      // Tab stays inside the open menu, as in any other dialog.
      if (e.key !== "Tab" || !panel.current) return;
      const items = Array.from(
        panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!panel.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [isOpen, onClose, focusTarget, panel]);
}
