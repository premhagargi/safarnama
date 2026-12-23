import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
// Previous self-hosted fonts preserved as comments:
// import "@fontsource-variable/cormorant-garamond/wght.css";
// import "@fontsource-variable/cormorant-garamond/wght-italic.css";
// import "@fontsource-variable/manrope";
// import "@fontsource-variable/geist-mono";
// import "@fontsource-variable/inter";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-sans",
});

import { PublicSiteShell } from "@/components/layout/PublicSiteShell";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_CARD, organizationLd, robots, websiteLd } from "@/lib/seo";
import { ASSET_ORIGIN, SITE } from "@/lib/site";
import { GlobalToaster } from "@/components/providers/GlobalToaster";
import { THEME_BOOT_SCRIPT } from "@/lib/admin/ui/theme-boot";
import { PHOTO_FADE_SCRIPT } from "@/lib/photo-boot";

// Trip dates and "From" prices are worked out against today's date when a page is built,
// so pages are rebuilt hourly in the background and a departure drops off the day it leaves.
export const revalidate = 3600;

export const metadata: Metadata = {
  // Relative images (preview cards, icons) resolve against the deployment that serves them.
  // Page addresses (canonical, og:url) are written in full from SITE.url.
  metadataBase: new URL(ASSET_ORIGIN),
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
    images: [{ url: SITE_CARD, width: 1200, height: 630, type: "image/jpeg", alt: `${SITE.name}: small-group trips in India and abroad` }],
  },
  twitter: { card: "summary_large_image", images: [SITE_CARD] },
  robots,
};

export const viewport: Viewport = {
  themeColor: "#27262D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the CRM theme script below sets data-oxd-theme on <html> before React loads.
    <html lang="en-IN" className={dmSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PHOTO_FADE_SCRIPT }} />
        <noscript>
          <style>{`img.oxd-photo{opacity:1;scale:1}.gallery-in,.gallery-in>*{animation-play-state:running!important}`}</style>
        </noscript>
      </head>
      <body>
        <a
          href="#main"
          className="sr-only-focusable fixed left-4 top-4 z-[300] bg-ivory px-4 py-2 text-ink"
        >
          Skip to content
        </a>
        <QueryProvider>
          <PublicSiteShell>{children}</PublicSiteShell>
        </QueryProvider>
        <JsonLd data={organizationLd()} />
        <JsonLd data={websiteLd()} />
        <GlobalToaster />
      </body>
    </html>
  );
}
