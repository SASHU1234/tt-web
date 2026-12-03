import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { absolute, routes } from "@/lib/seo";

// Canonical, absolute URLs only. No priority/changefreq (Google ignores them) and no lastmod
// (only useful when it is accurate). Empty while the site isn't indexable (staging/no domain).
export default function sitemap(): MetadataRoute.Sitemap {
  return site.indexable ? routes.map((r) => ({ url: absolute(r.path) })) : [];
}
