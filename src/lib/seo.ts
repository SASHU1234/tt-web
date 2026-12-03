import type { Metadata } from "next";
import { site } from "../config/site.ts";

/**
 * Page metadata from one place: unique title/description per page, self-referencing canonical,
 * matching Open Graph/Twitter fields, and noindex whenever the site isn't indexable.
 * `title` is the page-specific part; the layout template appends the brand.
 */
export function pageMetadata({
  title,
  description,
  path,
  image = OG_IMAGE,
}: {
  title: string;
  description: string;
  path: string;
  image?: { url: string; width: number; height: number; alt: string };
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // A page-level openGraph object replaces the root one, so the image is set explicitly here.
    openGraph: {
      type: "website",
      url: path,
      siteName: site.brand.name,
      title: `${title} | ${site.brand.name}`,
      description,
      locale: site.locale.og,
      images: [image],
    },
    twitter: { card: "summary_large_image", title: `${title} | ${site.brand.name}`, description, images: [image.url] },
    robots: site.indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export const absolute = (path: string) => new URL(path, site.url).toString();

/** Generated brand card (src/app/opengraph-image.tsx). Swap for a real product photo once supplied. */
const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${site.brand.name} — NFC Google review stands` };

/** Indexable routes. The sitemap, the SEO tests and the breadcrumbs all read this list. */
export const routes = [
  { path: "/", name: "Home" },
  { path: "/products", name: "Products" },
  { path: "/products/nfc", name: "NFC Only stand", parent: "/products" },
  { path: "/products/nfc-qr", name: "NFC + QR stand", parent: "/products" },
  { path: "/how-it-works", name: "How it works" },
  { path: "/businesses", name: "For businesses" },
  { path: "/faq", name: "FAQ" },
  { path: "/contact", name: "Contact" },
] as const;

/** schema.org BreadcrumbList for a route (Home › parent › page). */
export function breadcrumbs(path: string) {
  const chain: { path: string; name: string }[] = [];
  let r = routes.find((x) => x.path === path);
  while (r) {
    chain.unshift(r);
    const parent: string | undefined = "parent" in r ? r.parent : r.path === "/" ? undefined : "/";
    r = parent ? routes.find((x) => x.path === parent) : undefined;
  }
  return {
    "@type": "BreadcrumbList",
    itemListElement: chain.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absolute(c.path) })),
  };
}
