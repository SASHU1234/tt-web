import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { absolute } from "@/lib/seo";

// Production: everything crawlable. Staging / no domain configured: nothing crawlable.
export default function robots(): MetadataRoute.Robots {
  return site.indexable
    ? { rules: { userAgent: "*", allow: "/" }, sitemap: absolute("/sitemap.xml") }
    : { rules: { userAgent: "*", disallow: "/" } };
}
