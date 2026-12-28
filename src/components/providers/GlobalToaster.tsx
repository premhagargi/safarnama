"use client";

import { useEffect, useState } from "react";
import { useInAdminApp } from "@/lib/admin/app/app-mode";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { useCrmTheme } from "@/lib/admin/ui/theme";

/** The site's own body face (DM Sans, from app/layout.tsx), so guest toasts read like the page. */
const SITE_FONT = "var(--font-sans)";
const GAP = 12;

/**
 * Bars pinned to the bottom of phone and tablet screens: the trip page's price
 * bar, the checkout pay bar, the account tab bar, the itinerary bar. Toasts
 * sit just above whichever is showing instead of covering its button.
 */
const BOTTOM_BARS = ".move-paybar, .oxd-paybar, .move-tabbar, [data-toast-clearance]";

function useBottomClearance(pathname: string | null): number {
  const [clearance, setClearance] = useState(0);
  useEffect(() => {
    if (pathname === null) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let tallest = 0;
        document.querySelectorAll<HTMLElement>(BOTTOM_BARS).forEach((el) => {
          // Not drawn (lg:hidden on wide screens), or stepped aside: no room needed.
          // offsetHeight ignores the slide transform, so a bar mid-slide counts at full height.
          if (!el.getClientRects().length || el.dataset.away === "true") return;
          tallest = Math.max(tallest, el.offsetHeight);
        });
        setClearance(tallest);
      });
    };
    measure();
    // Bars mount after navigation, and the pay bar steps aside once the real button is on screen.
    const watch = new MutationObserver(measure);
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-away", "hidden"] });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [pathname]);
  return clearance;
}

/**
 * Single site-wide toast host. Admin and public routes want different
 * placement (top-right for a CRM, bottom-right for the public site), so this
 * swaps config by route rather than mounting a second <Toaster> — sonner's
 * store is global, so two mounted hosts render every toast twice.
 */
export function GlobalToaster() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");
  const crmTheme = useCrmTheme();
  const inApp = useInAdminApp();
  const clearance = useBottomClearance(isAdmin ? null : (pathname ?? "/"));

  if (isAdmin) {
    return (
      <Toaster
        position="top-right"
        richColors
        closeButton
        expand={false}
        theme={crmTheme}
        // Clear the CRM's 56px top bar on phones so the menu and search stay tappable.
        // In the admin app the app's own top bar sits above the page, so the toast sits at the page's top.
        mobileOffset={{ top: inApp ? 12 : 64 }}
        toastOptions={{
          style: {
            fontFamily: SITE_FONT,
            borderRadius: "0.75rem",
            fontSize: "0.84rem",
            fontWeight: 500,
            boxShadow:
              "0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)",
          },
          className: "onex-inter-toast",
        }}
      />
    );
  }

  return (
    <Toaster
      position="bottom-right"
      offset={clearance ? { bottom: clearance + GAP } : undefined}
      mobileOffset={{ bottom: clearance ? clearance + GAP : 16 }}
      richColors
      closeButton
      expand={false}
      toastOptions={{
        style: { fontFamily: SITE_FONT },
        className: "onex-inter-toast",
      }}
    />
  );
}
