import type { Metadata, Viewport } from "next";
// Self-hosted type: no requests to Google, no layout shift from a late stylesheet.
import "@fontsource-variable/cormorant-garamond/wght.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/manrope";
import "@fontsource-variable/geist-mono";
import "./globals.css";

import { SmoothScroll } from "@/components/scroll/SmoothScroll";
import { OriginProvider } from "@/components/origin/OriginContext";
import { PlannerProvider } from "@/components/planner/PlannerContext";
import { PlannerPane } from "@/components/planner/PlannerPane";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PageTransition } from "@/components/layout/PageTransition";
import { GsapObserver } from "@/components/layout/GsapObserver";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationLd, robots, websiteLd } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: SITE.locale,
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
    images: [{ url: "/og/default.png", width: 1200, height: 630, alt: SITE.name }],
  },
  twitter: { card: "summary_large_image", images: ["/og/default.png"] },
  robots,
};

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <a
          href="#main"
          className="sr-only-focusable fixed left-4 top-4 z-[300] bg-ivory px-4 py-2 text-ink"
        >
          Skip to content
        </a>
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
        <JsonLd data={organizationLd()} />
        <JsonLd data={websiteLd()} />
      </body>
    </html>
  );
}
