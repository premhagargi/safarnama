import type { NextConfig } from "next";

/**
 * Hosts that serve a copy of the site and must stay out of search: every *.vercel.app address except
 * the project's production one. Once Vercel's production address is a custom domain, that means all of them.
 */
function copyHostPattern(): string {
  const preview = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production";
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim().toLowerCase();
  if (preview || !prod || !prod.endsWith(".vercel.app")) return ".*\\.vercel\\.app";
  const escaped = prod.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return `(?!${escaped}$).*\\.vercel\\.app`;
}

/**
 * Full Next.js server & API routes build: supports dynamic Route Handlers (/api/explorer-profile)
 * and seamless serverless / Node deployment.
 */
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  reactStrictMode: true,
  poweredByHeader: false,
  // Private and not-for-search pages. The header keeps them out of results.
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    const privatePages = [
      "/admin/:path*",
      "/account/:path*",
      "/members/:path*",
      "/book/:path*",
      "/booking/:path*",
      "/itinerary/:path*",
      "/support/:ticket+",
      "/unsubscribe/:path*",
      "/review/:path*",
      "/documents/:path*",
      "/go/:path*",
      "/search/:path*",
      // Preview shop: take this out once products can be bought.
      "/merch/:path*",
    ].map((source) => ({ source, headers: noindex }));
    // Only the production address belongs in search. Preview builds and other vercel.app copies stay out;
    // the production vercel.app address stays in until a custom domain takes its place.
    const vercelCopy = {
      source: "/:path*",
      has: [{ type: "host" as const, value: copyHostPattern() }],
      headers: noindex,
    };
    // Stops other sites framing ours, content-type guessing, and leaking page
    // addresses (private links carry their secret in the address).
    const security = {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ],
    };
    return [security, ...privatePages, vercelCopy];
  },
  // Links from before the account area had real pages (/account/?tab=...).
  async redirects() {
    const tabs = {
      bookings: "trips",
      favourites: "saved",
      travellers: "travellers",
      wallet: "wallet",
      profile: "profile",
      support: "support",
    };
    // Events are hidden for now: the page stays in the code, visitors go home.
    const hidden = [{ source: "/events", destination: "/", permanent: false }];
    const accountTabs = Object.entries(tabs).map(([tab, page]) => ({
      source: "/account",
      has: [{ type: "query" as const, key: "tab", value: tab }],
      destination: `/account/${page}/`,
      permanent: false,
    }));
    return [...hidden, ...accountTabs];
  },
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
