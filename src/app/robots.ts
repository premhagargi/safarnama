import type { MetadataRoute } from "next";
import { INDEXABLE, SITE } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) {
    // Preview build: keep everything out of search until real trips are in.
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/r/", "/verify/", "/go/", "/review/", "/documents/", "/host/", "/pay/"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
