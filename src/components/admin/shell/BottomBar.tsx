"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/admin/ui/Icon";
import { cn } from "@/lib/admin/ui/cn";
import { bottomBarItems, useBottomBar } from "@/lib/admin/app/bottom-bar";
import { activeNavItem } from "./nav";

/** Short names that fit under an icon on a 360px phone. */
export const SHORT_LABEL: Record<string, string> = {
  "/admin/dashboard": "Home",
  "/admin/tickets": "Support",
  "/admin/documents": "Documents",
  "/admin/leads": "Explorers",
  "/admin/scouts": "Scouts",
  "/admin/members": "Club",
  "/admin/members/lookup": "Lookup",
  "/admin/campaigns": "Results",
  "/admin/links": "Links",
  "/admin/newsletters/subscribers": "Subscribers",
};

/**
 * Phones and tablets: four pages the team picked in Settings, then More for the
 * full menu. The current page widens to show its name; the others stay icons.
 */
export function BottomBar({
  counts,
  onOpenMenu,
  menuOpen,
}: {
  counts: Record<string, number>;
  onOpenMenu: () => void;
  menuOpen: boolean;
}) {
  const pathname = usePathname() ?? "/admin";
  const items = bottomBarItems(useBottomBar());
  const current = activeNavItem(pathname);
  const inBar = items.some((i) => i.href === current?.href);
  const selected = menuOpen || !inBar ? "more" : current!.href;

  return (
    <nav
      aria-label="Quick pages"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="mx-auto flex max-w-md items-center gap-2">
        <div
          className="pointer-events-auto relative flex h-[60px] min-w-0 flex-1 items-center rounded-full bg-white p-1.5 shadow-[0_8px_28px_rgb(28_25_23/0.16),0_1px_3px_rgb(28_25_23/0.08)] ring-1 ring-stone-200"
        >
          {items.map((item) => {
            const active = selected === item.href;
            const count = counts[item.href] ?? 0;
            const label = SHORT_LABEL[item.href] ?? item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-selected={active}
                aria-current={active ? "page" : undefined}
                aria-label={count > 0 ? `${item.label}, ${count} waiting` : item.label}
                className={cn(
                  "group relative flex h-12 min-w-0 basis-0 items-center justify-center gap-1.5 rounded-full outline-none transition-[flex-grow,background-color] duration-base ease-emphasis focus-visible:ring-2 focus-visible:ring-brand-crimson/40",
                  active ? "grow-[2.4] bg-stone-100 px-3" : "grow px-1"
                )}
              >
                <span className="relative grid shrink-0 place-items-center transition-transform duration-quick ease-standard group-active:scale-[0.9]">
                  <Icon name={item.icon} size={22} filled={active} className={active ? "text-brand-crimson" : "text-stone-600"} />
                  {count > 0 && (
                    <span
                      aria-hidden="true"
                      className="oxd-num absolute -right-2.5 -top-2 min-w-[18px] rounded-full bg-brand-crimson px-1 text-center text-[10px] font-semibold leading-[18px] text-white ring-2 ring-white"
                    >
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "min-w-0 truncate text-[13px] font-semibold text-stone-900 transition-opacity duration-quick ease-standard",
                    active ? "opacity-100 delay-75" : "hidden opacity-0"
                  )}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onOpenMenu}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          aria-label="More pages"
          className={cn(
            "group pointer-events-auto grid h-[60px] w-[60px] shrink-0 cursor-pointer place-items-center rounded-full shadow-[0_8px_28px_rgb(28_25_23/0.16),0_1px_3px_rgb(28_25_23/0.08)] ring-1 outline-none transition-colors duration-quick focus-visible:ring-2 focus-visible:ring-brand-crimson/40",
            selected === "more" ? "bg-stone-900 ring-stone-900" : "bg-white ring-stone-200"
          )}
        >
          <span className="transition-transform duration-quick ease-standard group-active:scale-[0.9]">
            <Icon name="apps" size={22} filled={selected === "more"} className={selected === "more" ? "text-white" : "text-stone-600"} />
          </span>
        </button>
      </div>
    </nav>
  );
}
