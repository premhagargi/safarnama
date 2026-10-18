import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://onexdestiny.com"),
  title: "ONE-X-DESTINY — Early Access",
  description:
    "An exclusive experience is on the way. Join the ONE-X-DESTINY priority list for early-bird access.",
  openGraph: {
    type: "website",
    title: "ONE-X-DESTINY — An exclusive experience is on the way.",
    description: "Join the priority list for early-bird access.",
  },
};

export const viewport: Viewport = {
  themeColor: "#2E0810",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700;800;900&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Manrope:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
