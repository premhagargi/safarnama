"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { OriginProvider } from "@/components/origin/OriginContext";
import { PlannerProvider } from "@/components/planner/PlannerContext";
import { PlannerPane } from "@/components/planner/PlannerPane";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PageTransition } from "@/components/layout/PageTransition";
import { GsapObserver } from "@/components/layout/GsapObserver";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { SmoothScroll } from "@/components/scroll/SmoothScroll";

/**
 * PublicSiteShell isolates public marketing website features
 * (SmoothScroll, SiteHeader, SiteFooter, PlannerPane, etc.)
 * so the standalone Enterprise Admin CRM (/admin/*) runs in its
 * own dedicated, unpolluted application environment.
 */
export function PublicSiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <QueryProvider>
      <OriginProvider>
        <PlannerProvider>
          <SmoothScroll />
          <ScrollToTop />
          <GsapObserver />
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <PageTransition />
          <PlannerPane />
        </PlannerProvider>
      </OriginProvider>
    </QueryProvider>
  );
}
