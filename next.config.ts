import type { NextConfig } from "next";
import { securityHeaders, shareableAssets, svgHeaders } from "./src/lib/security-headers.ts";

const headers = securityHeaders({
  production: process.env.NODE_ENV === "production",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  ga4Id: process.env.NEXT_PUBLIC_GA4_ID,
  cspReportOnly: process.env.CSP_REPORT_ONLY,
  cspReportUri: process.env.CSP_REPORT_URI,
  cspStrictProbe: process.env.CSP_STRICT_PROBE,
});

const nextConfig: NextConfig = {
  // Lets the e2e suite build into its own folder with test contact details, never touching .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  images: {
    // Product photos (supplied later) are served as AVIF/WebP at responsive sizes.
    formats: ["image/avif", "image/webp"],
    // Only local product photos may be optimized, at one quality, with no remote sources.
    // Not public/products/: the proxy owns /products/* and would 404 every file there.
    localPatterns: [{ pathname: "/media/**", search: "" }],
    qualities: [75],
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/:path*", headers },
      ...shareableAssets.map((source) => ({
        source,
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      })),
      // Last, so its policy replaces the page policy for SVG responses.
      { source: "/:path*.svg", headers: svgHeaders },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
