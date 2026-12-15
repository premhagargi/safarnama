"use client";

import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { useCrmTheme } from "@/lib/admin/ui/theme";

const SANS_STACK =
  "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif";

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

  if (isAdmin) {
    return (
      <Toaster
        position="top-right"
        richColors
        closeButton
        expand={false}
        theme={crmTheme}
        toastOptions={{
          style: {
            fontFamily: SANS_STACK,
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
      mobileOffset={{ bottom: 88 }}
      richColors
      closeButton
      expand={false}
      toastOptions={{
        style: { fontFamily: SANS_STACK },
        className: "onex-inter-toast",
      }}
    />
  );
}
