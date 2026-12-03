/**
 * Single source of truth for brand, product and contact data.
 * `null` / empty means "not supplied yet": the UI hides the item rather than inventing it.
 * Contact values can come from environment variables (see .env.example) or be written here.
 * Never put secrets here — this file ships to the browser.
 */

export type ProductId = "nfc" | "nfc-qr";
export type Spec = { label: string; value: string };
export type Media = { src: string; alt: string; width: number; height: number };

export type Product = {
  id: ProductId;
  index: string;
  name: string;
  tagline: string;
  summary: string;
  features: string[];
  idealFor: string;
  /** Search title/description for the product page (page-specific part; the brand is appended). */
  seo: { title: string; description: string };
  /** Verified specifications only (size, material, finish…). Empty until confirmed. */
  specs: Spec[];
  /** Real product photos under /public/media (src "/media/…"). The first one is also the no-WebGL fallback image. */
  media: Media[];
  /** Path under /public to a .glb model (see README "Replacing the procedural stand"). */
  model: string | null;
};

const env = (value: string | undefined) => (value && value.trim()) || null;

export const site = {
  brand: {
    // TODO(brand): replace with the real brand name and logo.
    name: "Brand Name",
    logo: null as string | null,
    description: "NFC review cards and countertop stands that open your Google review page with one tap.",
  },
  /** Public origin (website domain) for canonical URLs, sitemap and Open Graph. */
  url: env(process.env.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000",
  /**
   * Search indexing is only allowed once the real domain is configured, and can be switched off
   * for staging/previews with NEXT_PUBLIC_NOINDEX=true (noindex meta + robots.txt Disallow).
   */
  indexable: !!env(process.env.NEXT_PUBLIC_SITE_URL) && process.env.NEXT_PUBLIC_NOINDEX !== "true",
  /** html lang / Open Graph locale. India is the provisional market until confirmed. */
  locale: { lang: "en-IN", og: "en_IN" },
  /** Confirmed service area, e.g. "Chennai and across India". Null until confirmed — no location claims are made. */
  serviceArea: null as string | null,
  /** Verified Google Business Profile URL. Null until one exists. */
  googleBusinessProfile: null as string | null,
  seo: {
    /** Google Search Console HTML-tag verification token (content value only). */
    googleVerification: env(process.env.NEXT_PUBLIC_GSC_VERIFICATION),
    /** Google Analytics 4 measurement ID, e.g. G-XXXXXXXXXX. Analytics loads only when set. */
    ga4Id: env(process.env.NEXT_PUBLIC_GA4_ID),
    /** GA4 analytics_storage before any consent banner: "denied" (default) or "granted". */
    ga4ConsentDefault: process.env.NEXT_PUBLIC_GA4_CONSENT_DEFAULT === "granted" ? "granted" : "denied",
  },
  contact: {
    /** WhatsApp Business number in international format, digits only — e.g. 919812345678 (country code + number). */
    whatsapp: env(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER),
    /** Gmail (or any) address that receives quotation emails. */
    email: env(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  },
  social: [] as { label: string; href: string }[],
  legal: [] as { label: string; href: string }[],
  /** Verified compatibility statement for the brand's own stands. */
  compatibility: null as string | null,
  /** Custom branding: `offered: true` shows the branding question in the quote form. */
  customization: { offered: null as boolean | null, options: [] as string[] },
  delivery: null as string | null,
  /** Live demo destinations (e.g. a demo stand at a trade show). Shown only when set (https). */
  demo: { nfcUrl: null as string | null, qrUrl: null as string | null },
  quote: {
    quantities: [1, 5, 10, 25, 50, 100],
    maxQuantity: 100000,
    categories: ["Restaurant", "Café", "Retail store", "Salon", "Hotel", "Clinic", "Showroom", "Service business", "Other"],
  },
  nav: [
    { label: "Products", href: "/products" },
    { label: "How it works", href: "/how-it-works" },
    { label: "For businesses", href: "/businesses" },
    { label: "FAQ", href: "/faq" },
    { label: "Contact", href: "/contact" },
  ],
};

export const products: Product[] = [
  {
    id: "nfc",
    index: "01",
    name: "NFC Only",
    tagline: "Tap to review.",
    summary: "An NFC stand that opens your Google review page when a customer holds their phone near it.",
    features: [
      "Embedded NFC tag encoded with your review link",
      "No app needed on the customer's phone",
      "Sits on a counter, desk or reception",
    ],
    idealFor: "Counters, reception desks and checkout points where you want reviews.",
    seo: {
      title: "NFC Only Google review stand",
      description:
        "A countertop stand with an NFC tag that opens your Google review page when customers tap their phone. No app needed. Request a quote on WhatsApp or by email.",
    },
    specs: [],
    media: [],
    model: null,
  },
  {
    id: "nfc-qr",
    index: "02",
    name: "NFC + QR",
    tagline: "Tap to review. Scan to order.",
    summary: "The same tap-to-review NFC stand, plus a printed QR code that opens your ordering page.",
    features: [
      "Everything in NFC Only",
      "Printed QR code for your ordering page",
      "Review link and ordering link set separately",
    ],
    idealFor: "Tables and counters where guests also order — cafés, restaurants, hotels.",
    seo: {
      title: "NFC + QR stand for Google reviews and QR ordering",
      description:
        "One stand, two jobs: tap to open your Google review page, scan the printed QR code to open your ordering page. Separate links for each. Request a quote.",
    },
    specs: [],
    media: [],
    model: null,
  },
];

export const findProduct = (id: unknown) => products.find((p) => p.id === id);

/** Returns the URL only if it is a valid https URL; otherwise null. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** Essential settings that are still placeholders. Logged as a warning in development. */
export function missingConfig(config = site): string[] {
  const missing: string[] = [];
  if (config.brand.name === "Brand Name") missing.push("brand.name");
  if (!config.contact.whatsapp) missing.push("contact.whatsapp (NEXT_PUBLIC_WHATSAPP_NUMBER)");
  if (!config.contact.email) missing.push("contact.email (NEXT_PUBLIC_CONTACT_EMAIL)");
  if (config.url.includes("localhost")) missing.push("url (NEXT_PUBLIC_SITE_URL)");
  return missing;
}
