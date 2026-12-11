import type { NextConfig } from "next";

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
    return Object.entries(tabs).map(([tab, page]) => ({
      source: "/account",
      has: [{ type: "query" as const, key: "tab", value: tab }],
      destination: `/account/${page}/`,
      permanent: false,
    }));
  },
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
