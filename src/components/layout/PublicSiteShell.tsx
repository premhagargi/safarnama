"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { OriginProvider } from "@/components/origin/OriginContext";
import { FavouritesProvider } from "@/components/trip/FavouritesContext";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PageTransition } from "@/components/layout/PageTransition";
import { GsapObserver } from "@/components/layout/GsapObserver";
import { PageMoves } from "@/components/scroll/PageMoves";
import { VisitTracker } from "@/components/layout/VisitTracker";
import { SmoothScroll } from "@/components/scroll/SmoothScroll";

/**
 * PublicSiteShell isolates public marketing website features
 * (SmoothScroll, SiteHeader, SiteFooter, FavouritesProvider, etc.)
 * so the standalone Enterprise Admin CRM (/admin/*) runs in its
 * own dedicated, unpolluted application environment.
 */
export function PublicSiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");
  const isSearchPage = pathname?.startsWith("/search");

  if (isAdmin) {
    return <>{children}</>;
  }

  // The account area has its own navigation, so no marketing header or footer.
  // The passports page is a focused task with its own bar, so neither shows there either.
  const isAccount = pathname?.startsWith("/account") || pathname?.startsWith("/documents");

  return (
    <QueryProvider>
      <OriginProvider>
        <FavouritesProvider>
          <VisitTracker />
          <SmoothScroll />
          <PageMoves />
          <GsapObserver />
          {/* On its own, so the menu answers a tap before the rest of the page is awake. */}
          <Suspense>{isAccount ? null : <SiteHeader />}</Suspense>
          <main id="main">{children}</main>
          <Suspense>
            {isAccount ? null : isSearchPage ? (
              <div className="hidden md:block">
                <SiteFooter />
              </div>
            ) : (
              <SiteFooter />
            )}
          </Suspense>
          <PageTransition />
        </FavouritesProvider>
      </OriginProvider>
    </QueryProvider>
  );
}
