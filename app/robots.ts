import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/site-url";
import { AI_AGENTS, PRIVATE_PATHS } from "@/lib/crawlers";

/*
 * Two groups with the same rules: the AI search and answer engines by name,
 * and everyone else. Why both, and the sources for every name, are in
 * lib/crawlers.ts.
 */

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_AGENTS, allow: "/", disallow: PRIVATE_PATHS },
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
    ],
    sitemap: `${getAppUrl()}/sitemap.xml`,
  };
}
