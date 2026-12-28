"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "@/components/admin/ui/Icon";
import { Badge, Kbd } from "@/components/admin/ui/Badge";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { toastError } from "@/lib/admin/error-toast";
import { CommandPalette } from "./CommandPalette";
import { activeNavItem } from "./nav";
import { useFeedbackFlash } from "@/lib/admin/ui/use-done-flash";
import { setCrmTheme, useCrmTheme } from "@/lib/admin/ui/theme";
import { cn } from "@/lib/admin/ui/cn";

/** `chromeless`: inside the admin app, which draws its own top bar; only the search panel stays. */
export function Header({ chromeless = false }: { chromeless?: boolean }) {
  const pathname = usePathname() ?? "/admin";
  const queryClient = useQueryClient();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const flash = useFeedbackFlash(1000);
  const current = activeNavItem(pathname);

  useEffect(() => {
    const open = () => setPaletteOpen(true);
    window.addEventListener("oxd:open-search", open);
    return () => window.removeEventListener("oxd:open-search", open);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      // invalidateQueries settles even when every refetch failed, so look at what is on screen.
      const failed = queryClient
        .getQueryCache()
        .findAll({ queryKey: ["admin"], type: "active" })
        .find((q) => q.state.status === "error");
      if (failed) {
        flash.fail();
        toastError("Some of this page didn't refresh", failed.state.error, { id: "admin-refresh" });
      } else {
        flash.succeed();
      }
    } catch (err) {
      flash.fail();
      toastError("Couldn't refresh", err, { id: "admin-refresh" });
    } finally {
      setRefreshing(false);
    }
  };

  if (chromeless) return paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} /> : null;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-stone-200 bg-white px-4 sm:px-6">
      <Link href="/admin/dashboard" className="flex shrink-0 items-center rounded-md sm:hidden" aria-label="One X Destiny operations, home">
        <Logo tone="paper" size="sm" asLink={false} className="oxd-only-light" />
        <Logo tone="night" size="sm" asLink={false} className="oxd-only-dark" />
      </Link>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] sm:flex">
        <span className="text-stone-500">Operations</span>
        <Icon name="chevronRight" size={12} className="text-stone-300" />
        <span className="truncate font-medium text-stone-900" aria-current="page">
          {current?.label ?? "Dashboard"}
        </span>
      </nav>

      {process.env.NODE_ENV !== "production" && (
        <span className="hidden lg:contents">
          <Badge tone="amber" dot>
            Development
          </Badge>
        </span>
      )}

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-keyshortcuts="Meta+K Control+K"
        className="ml-auto hidden h-8 w-full max-w-72 cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-[13px] text-stone-500 transition-colors hover:border-stone-300 hover:bg-white sm:flex sm:w-72"
      >
        <Icon name="search" size={14} />
        <span className="flex-1 truncate text-left">Search or jump to…</span>
        <span className="hidden items-center gap-0.5 sm:inline-flex">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <Button
        variant="ghost"
        size="md"
        icon="search"
        onClick={() => setPaletteOpen(true)}
        aria-label="Search or jump to"
        className="ml-auto sm:hidden"
      />
      <Button
        variant="ghost"
        size="sm"
        icon="refresh"
        className="max-sm:h-9 max-sm:w-9"
        loading={refreshing}
        done={flash.done}
        failed={flash.failed}
        onClick={refresh}
        aria-label="Refresh all data"
        title="Refresh all data"
      />
      <ThemeToggle />
      <span className="hidden md:contents">
        <ButtonLink href="/" external variant="ghost" size="sm" iconRight="external">
          View site
        </ButtonLink>
      </span>

      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </header>
  );
}

/** Sun in dark mode (tap for light), moon in light mode (tap for dark). The icons cross-fade and turn a little. */
function ThemeToggle() {
  const theme = useCrmTheme();
  const dark = theme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={() => setCrmTheme(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className="relative grid h-9 w-9 shrink-0 sm:h-8 sm:w-8 cursor-pointer place-items-center rounded-lg text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
    >
      <Icon
        name="moon"
        size={16}
        className={cn("absolute transition-[opacity,transform] duration-200 ease-out", dark ? "-rotate-45 scale-75 opacity-0" : "rotate-0 scale-100 opacity-100")}
      />
      <Icon
        name="sun"
        size={16}
        className={cn("absolute transition-[opacity,transform] duration-200 ease-out", dark ? "rotate-0 scale-100 opacity-100" : "rotate-45 scale-75 opacity-0")}
      />
    </button>
  );
}
