import type { NextConfig } from "next";

/**
 * Static export: `npm run build` writes a fully static site to /out.
 * No server, no API routes, no runtime data — this is the frontend-only
 * preview build described in docs/IMPLEMENTATION.md.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
