"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { AuthForm } from "@/components/auth/AuthModal";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { useSession } from "@/lib/scout-session";
import { ACCOUNT_SECTIONS } from "./sections";
import { Loading } from "./ui";

/** Phone tab bar: the four places people go back and forth between. */
const TABS: { href: string; label: string; icon: HouseIconName }[] = [
  { href: "/", label: "Explore", icon: "compass" },
  { href: "/account/saved/", label: "Saved", icon: "saved" },
  { href: "/account/trips/", label: "Trips", icon: "ticket" },
  { href: "/account/", label: "Account", icon: "user" },
];

const tabClass = "flex h-[4.5rem] flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold";

const withSlash = (path: string) => (path.endsWith("/") ? path : `${path}/`);

/**
 * The account area's own chrome. It replaces the marketing header and footer:
 * phones get a back button and a bottom tab bar, desktops a sidebar.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const path = withSlash(usePathname() ?? "/account/");
  const { me, refresh } = useSession();

  const isHome = path === "/account/";
  const parent = path.startsWith("/account/trips/") && path !== "/account/trips/" ? "/account/trips/" : "/account/";
  const activeTab = TABS.find((t) => t.href !== "/" && t.href !== "/account/" && path.startsWith(t.href))?.href ?? "/account/";

  return (
    <div className="min-h-svh bg-paper-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-ink lg:pb-0">
      {/* Padded by the top safe area so, when the site runs full screen on a phone,
          nothing here sits under the status bar where taps don't reach the page. */}
      <header className="sticky top-0 z-40 border-b border-paper-line bg-paper-0 pt-[env(safe-area-inset-top)] print:hidden">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 lg:px-8">
          <div className="flex items-center gap-1">
            {!isHome ? (
              <Link href={parent} aria-label="Back" className="-ml-3 grid h-11 w-11 place-items-center rounded-full lg:hidden">
                <HouseIcon name="arrowLeft" size={22} />
              </Link>
            ) : null}
            <Logo tone="paper" size="sm" priority />
          </div>
          {/* A plain link on purpose: leaving the account area always does a full,
              fresh load of the home page, so the tap works whatever state the
              account screen is in. Phones have Explore in the tab bar for this. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="btn btn-ghost-paper relative z-10 hidden touch-manipulation lg:inline-flex">
            Back to home
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-[1120px] px-4 py-6 lg:px-8 lg:py-10 print:p-0">
        {me === undefined ? (
          <Loading />
        ) : me === null ? (
          <div className="mx-auto max-w-md rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-8">
            <AuthForm
              title="Log in to your account"
              subtitle="See your trips, saved places and travellers."
              onSuccess={() => void refresh()}
            />
          </div>
        ) : (
          <div className="grid items-start gap-12 lg:grid-cols-[220px_minmax(0,1fr)]">
            <nav aria-label="Account" className="sticky top-24 hidden lg:block print:hidden">
              <ul className="grid gap-1">
                {[{ href: "/account/", label: "Overview", icon: "dashboard" as HouseIconName }, ...ACCOUNT_SECTIONS].map((s) => {
                  const active = s.href === "/account/" ? isHome : path.startsWith(s.href);
                  return (
                    <li key={s.href}>
                      <Link
                        href={s.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors ${
                          active ? "bg-night-900 text-ivory" : "text-ink-soft hover:bg-paper-100"
                        }`}
                      >
                        <HouseIcon name={s.icon} size={18} filled={active} />
                        {s.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="min-w-0">{children}</div>
          </div>
        )}
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-paper-line bg-paper-0 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
      >
        <ul className="grid grid-cols-4">
          {TABS.map((t) => {
            const active = t.href === activeTab;
            return (
              <li key={t.href}>
                {t.href === "/" ? (
                  // Explore leaves the account area: a plain link, like "Back to home".
                  // eslint-disable-next-line @next/next/no-html-link-for-pages
                  <a href="/" className={`${tabClass} touch-manipulation text-ink-muted`}>
                    <HouseIcon name={t.icon} size={24} />
                    {t.label}
                  </a>
                ) : (
                  <Link
                    href={t.href}
                    aria-current={active ? "page" : undefined}
                    className={`${tabClass} ${active ? "text-ink" : "text-ink-muted"}`}
                  >
                    <HouseIcon name={t.icon} size={24} filled={active} />
                    {t.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
