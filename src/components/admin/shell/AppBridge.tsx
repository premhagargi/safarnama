"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { activeNavItem } from "./nav";
import { useQueueCounts } from "./Sidebar";
import { openFileInApp, postToApp } from "@/lib/admin/app/app-mode";
import { toastError } from "@/lib/admin/error-toast";
import { setCrmTheme, useCrmTheme } from "@/lib/admin/ui/theme";
import { onSessionExpired } from "@/lib/admin/session-expiry";

/**
 * Inside the admin app: tells the app which page is showing (for its top bar),
 * the waiting counts (for its bottom bar badges) and the theme, and answers the
 * app's refresh, search, theme and sign-out buttons. Renders nothing.
 */
export function AppBridge({ onSignOut }: { onSignOut: () => Promise<void> | void }) {
  const pathname = usePathname() ?? "/admin";
  const queryClient = useQueryClient();
  const counts = useQueueCounts();
  const theme = useCrmTheme();
  const signOut = useRef(onSignOut);
  useEffect(() => {
    signOut.current = onSignOut;
  }, [onSignOut]);

  useEffect(() => {
    const title = activeNavItem(pathname)?.label ?? "One X Destiny";
    postToApp({ type: "route", path: pathname + window.location.search, title });
  }, [pathname]);

  const countsKey = JSON.stringify(counts);
  useEffect(() => {
    postToApp({ type: "counts", counts: JSON.parse(countsKey) as Record<string, number> });
  }, [countsKey]);

  useEffect(() => {
    postToApp({ type: "theme", theme });
  }, [theme]);

  useEffect(() => onSessionExpired(() => postToApp({ type: "session", signedIn: false })), []);

  useEffect(() => {
    window.__oxdAdmin = {
      refresh: async () => {
        await queryClient.invalidateQueries({ queryKey: ["admin"] });
        return !queryClient.getQueryCache().findAll({ queryKey: ["admin"], type: "active" }).some((q) => q.state.status === "error");
      },
      openSearch: () => window.dispatchEvent(new Event("oxd:open-search")),
      setTheme: (t) => setCrmTheme(t),
      signOut: async () => {
        await signOut.current();
      },
    };
    return () => {
      delete window.__oxdAdmin;
    };
  }, [queryClient]);

  // A sheet, drawer or dialog is open: the app moves its floating bar out of the way so the sheet's buttons can be reached.
  useEffect(() => {
    let last = false;
    const check = () => {
      const open = Boolean(document.querySelector('[aria-modal="true"], [role="dialog"]:not([hidden])'));
      if (open !== last) {
        last = open;
        postToApp({ type: "overlay", open });
      }
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal", "role", "hidden"] });
    check();
    return () => {
      observer.disconnect();
      if (last) postToApp({ type: "overlay", open: false });
    };
  }, []);

  // New windows don't exist in the app: CRM files open in the share sheet, other sites in the phone's browser.
  useEffect(() => {
    const open = (raw: string) => {
      let url: URL;
      try {
        url = new URL(raw, window.location.href);
      } catch {
        return;
      }
      if (url.origin === window.location.origin && url.pathname.startsWith("/api/")) {
        openFileInApp(url.href).catch((e) => toastError("Couldn't open the file", e));
      } else if (url.origin === window.location.origin && url.pathname.startsWith("/admin")) {
        window.location.assign(url.href);
      } else {
        postToApp({ type: "open-external", url: url.href });
      }
    };
    const original = window.open;
    window.open = ((u?: string | URL) => {
      if (u) open(String(u));
      return null;
    }) as typeof window.open;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented) return;
      const external = a.target === "_blank" || new URL(a.href, window.location.href).origin !== window.location.origin;
      const special = /^(tel|mailto|sms|whatsapp):/i.test(a.href);
      if (special) {
        e.preventDefault();
        postToApp({ type: "open-external", url: a.href });
      } else if (external) {
        e.preventDefault();
        open(a.href);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => {
      window.open = original;
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return null;
}
