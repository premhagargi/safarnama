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
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
