import { products, safeUrl, site } from "@/config/site";
import { contactChannels } from "@/lib/quote";
import { absolute, breadcrumbs } from "@/lib/seo";

/** Renders JSON-LD. "<" is escaped so the data can never close the script element. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

const ORG_ID = () => absolute("/#organization");

/**
 * Organization + WebSite, site-wide. Only configured facts: no address, no ratings,
 * no LocalBusiness until a real location and Google Business Profile exist.
 */
export function SiteJsonLd() {
  const { whatsapp, email } = contactChannels();
  const sameAs = [safeUrl(site.googleBusinessProfile), ...site.social.map((s) => safeUrl(s.href))].filter(Boolean);
  const org = {
    "@type": "Organization",
    "@id": ORG_ID(),
    name: site.brand.name,
    url: absolute("/"),
    description: site.brand.description,
    ...(site.brand.logo ? { logo: absolute(site.brand.logo) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(email ? { email } : {}),
    ...(whatsapp || email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "sales",
            ...(whatsapp ? { telephone: `+${whatsapp}` } : {}),
            ...(email ? { email } : {}),
            ...(site.serviceArea ? { areaServed: site.serviceArea } : {}),
          },
        }
      : {}),
  };
  const website = { "@type": "WebSite", "@id": absolute("/#website"), name: site.brand.name, url: absolute("/"), publisher: { "@id": ORG_ID() } };
  return <JsonLd data={{ "@context": "https://schema.org", "@graph": [org, website] }} />;
}

/** WebPage + BreadcrumbList (+ optional extra nodes such as Product) for one route. */
export function PageJsonLd({ path, name, description, extra = [] }: { path: string; name: string; description: string; extra?: object[] }) {
  const page = {
    "@type": "WebPage",
    "@id": absolute(path),
    url: absolute(path),
    name,
    description,
    inLanguage: site.locale.lang,
    isPartOf: { "@id": absolute("/#website") },
    ...(path === "/" ? {} : { breadcrumb: breadcrumbs(path) }),
  };
  return <JsonLd data={{ "@context": "https://schema.org", "@graph": [page, ...extra] }} />;
}

/**
 * Product nodes from configured facts only. No Offer, price, availability, rating or review:
 * the site has no fixed prices or checkout. (Google product rich results need one of
 * offers/review/aggregateRating, so these pages are not eligible — by design, not by omission.)
 */
export function productNodes(only?: string) {
  return products
    .filter((p) => !only || p.id === only)
    .map((p) => ({
      "@type": "Product",
      "@id": absolute(`/products/${p.id}#product`),
      name: `${site.brand.name} ${p.name} stand`,
      description: p.summary,
      url: absolute(`/products/${p.id}`),
      brand: { "@type": "Brand", name: site.brand.name },
      manufacturer: { "@id": ORG_ID() },
      ...(p.media.length ? { image: p.media.map((m) => absolute(m.src)) } : {}),
      ...(p.specs.length ? { additionalProperty: p.specs.map((s) => ({ "@type": "PropertyValue", name: s.label, value: s.value })) } : {}),
    }));
}
