import type { Metadata, Viewport } from "next";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/manrope";
import "@fontsource-variable/geist-mono";
import "./globals.css";

import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PreviewBanner } from "@/components/layout/PreviewBanner";
import { RevealObserver } from "@/components/layout/RevealObserver";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { OriginProvider } from "@/components/origin/OriginContext";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE } from "@/lib/site";
import { organizationLd, robots, websiteLd } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  robots,
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: false },
  category: "travel",
};

export const viewport: Viewport = {
  themeColor: "#0B0A08",
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        {/* Marks JS as available so reveal animations never hide content without it. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <a href="#main" className="sr-only-focusable fixed left-4 top-4 z-[100] bg-ivory px-4 py-3 text-ink">
          Skip to content
        </a>
        <OriginProvider>
          <PreviewBanner />
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
        </OriginProvider>
        <RevealObserver />
        <ScrollToTop />
        <JsonLd data={[organizationLd(), websiteLd()]} />
      </body>
    </html>
  );
}
