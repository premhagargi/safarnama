"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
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

export function Header({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const pathname = usePathname() ?? "/admin";
  const queryClient = useQueryClient();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const flash = useFeedbackFlash(1000);
  const current = activeNavItem(pathname);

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

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-stone-200 bg-white px-4 sm:px-6">
      <Button variant="ghost" size="md" icon="menu" onClick={onOpenSidebar} aria-label="Open menu" className="lg:hidden" />

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] sm:flex">
        <span className="text-stone-500">Operations</span>
        <Icon name="chevronRight" size={12} className="text-stone-300" />
        <span className="truncate font-medium text-stone-900" aria-current="page">
          {current?.label ?? "Dashboard"}
        </span>
      </nav>

      {process.env.NODE_ENV !== "production" && (
        <Badge tone="amber" dot className="hidden md:inline-flex">
          Development
        </Badge>
      )}

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-keyshortcuts="Meta+K Control+K"
        className="ml-auto flex h-8 w-full max-w-72 cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-[13px] text-stone-500 transition-colors hover:border-stone-300 hover:bg-white sm:w-72"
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
        size="sm"
        icon="refresh"
        loading={refreshing}
        done={flash.done}
        failed={flash.failed}
        onClick={refresh}
        aria-label="Refresh all data"
        title="Refresh all data"
      />
      <ThemeToggle />
      <ButtonLink href="/" external variant="ghost" size="sm" iconRight="external" className="hidden md:inline-flex">
        View site
      </ButtonLink>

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
      className="relative grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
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
