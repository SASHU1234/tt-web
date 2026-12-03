/**
 * Quotation enquiry: validation, message text and WhatsApp / Gmail / mailto links.
 * Pure (no DOM, no network). Nothing is sent or stored — the customer sends the message
 * themselves from WhatsApp or their email app.
 * Relative .ts import so `node --test` can load it without a bundler.
 */
import { findProduct, site, type ProductId } from "../config/site.ts";

export type QuoteProduct = ProductId | "both";
export type Branding = "" | "yes" | "no" | "unsure";
export type QuoteInput = {
  product: QuoteProduct | "";
  quantity: string;
  businessName: string;
  category: string;
  branding: Branding;
  city: string;
  notes: string;
};
export type QuoteField = keyof QuoteInput;
export type QuoteErrors = Partial<Record<QuoteField, string>>;

export const LIMITS = { name: 120, city: 80, notes: 800 } as const;

export const emptyQuote = (product: QuoteProduct | "" = "", quantity = ""): QuoteInput => ({
  product,
  quantity,
  businessName: "",
  category: "",
  branding: "",
  city: "",
  notes: "",
});

/** Whole number from 1 to site.quote.maxQuantity, or null. */
export function parseQuantity(raw: string, max = site.quote.maxQuantity): number | null {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= max ? n : null;
}

export function productLabel(p: QuoteProduct | ""): string {
  if (p === "both") return "Both (NFC Only and NFC + QR)";
  return findProduct(p)?.name ?? "";
}

const PRODUCTS: (QuoteProduct | "")[] = ["nfc", "nfc-qr", "both"];
const BRANDING_VALUES: Branding[] = ["", "yes", "no", "unsure"];

/** Every field is checked against an allowlist or a length limit — the UI controls are not trusted. */
export function validateQuote(q: QuoteInput): QuoteErrors {
  const e: QuoteErrors = {};
  if (!PRODUCTS.includes(q.product)) e.product = "Choose a stand.";
  if (parseQuantity(q.quantity) === null)
    e.quantity = `Enter a whole number from 1 to ${site.quote.maxQuantity.toLocaleString("en-IN")}.`;
  if (q.category && !site.quote.categories.includes(q.category)) e.category = "Choose a category from the list.";
  if (!BRANDING_VALUES.includes(q.branding)) e.branding = "Choose an option from the list.";
  if (q.businessName.length > LIMITS.name) e.businessName = `Keep this under ${LIMITS.name} characters.`;
  if (q.city.length > LIMITS.city) e.city = `Keep this under ${LIMITS.city} characters.`;
  if (q.notes.length > LIMITS.notes) e.notes = `Keep this under ${LIMITS.notes} characters.`;
  return e;
}

/**
 * Makes free text safe to put in a message and a URL without mangling real names:
 * - control characters (C0, DEL, C1) and Unicode line/paragraph separators become spaces
 *   (line breaks are kept in notes only),
 * - bidirectional override/isolate controls are removed, so the preview can't be visually reordered,
 * - unpaired UTF-16 surrogates become U+FFFD, because encodeURIComponent throws on them.
 * Tamil and other scripts — including ZWJ/ZWNJ (U+200C/U+200D) — are left untouched.
 */
const clean = (s: string, keepNewlines = false) =>
  s
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD")
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(keepNewlines ? /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029]/g : /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, " ")
    .trim();
const orNone = (s: string) => clean(s) || "Not specified";

const BRANDING: Record<Exclude<Branding, "">, string> = { yes: "Yes", no: "No", unsure: "Not sure yet" };

export function buildEnquiry(q: QuoteInput, brandingOffered = site.customization.offered === true): string {
  const lines = [
    "Hello, I would like to request a quotation.",
    "",
    `Product: ${productLabel(q.product) || "Not specified"}`,
    `Quantity: ${parseQuantity(q.quantity) ?? "Not specified"}`,
    `Business Name: ${orNone(q.businessName)}`,
    `Business Category: ${orNone(q.category)}`,
    ...(brandingOffered ? [`Custom Branding: ${q.branding ? BRANDING[q.branding] : "Not specified"}`] : []),
    `Delivery City: ${orNone(q.city)}`,
    `Additional Requirements: ${clean(q.notes, true) || "None"}`,
    "",
    "Please share the pricing and delivery details.",
  ];
  return lines.join("\n");
}

export function enquirySubject(q: QuoteInput): string {
  const qty = parseQuantity(q.quantity);
  const name = clean(q.businessName);
  return ["Quotation request", productLabel(q.product), qty ? `× ${qty}` : "", name ? `— ${name}` : ""]
    .filter(Boolean)
    .join(" ");
}

/**
 * WhatsApp click-to-chat number: international format, digits only, no leading zeros
 * (https://faq.whatsapp.com/5913398998672934). Returns null for anything that can't be valid E.164.
 */
export function normaliseWhatsApp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/^\s*(\+|00)/, "").replace(/\D/g, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

/**
 * Conservative address check for the configured business email. Characters that are legal in RFC 5322
 * but meaningful in URLs (?, &, =, %, #) are rejected, so the address can never smuggle extra
 * mailto/Gmail parameters such as cc/bcc. Internationalised domains must be given in punycode.
 */
export const isEmail = (s: string | null | undefined): s is string =>
  !!s &&
  s.length <= 254 &&
  /^[A-Za-z0-9._+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(s);

/**
 * Longest contact link we hand to the browser. Multibyte text (e.g. Tamil) grows ~9× when
 * percent-encoded; past this size WhatsApp or Gmail may reject the link, so the UI offers copy instead.
 */
export const MAX_LINK_LENGTH = 8000;

export function whatsappUrl(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** Gmail web compose (opens a prefilled draft; nothing is sent until the user presses Send). */
export function gmailComposeUrl(to: string, subject: string, body: string): string {
  const q = (s: string) => encodeURIComponent(s);
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${q(to)}&su=${q(subject)}&body=${q(body)}`;
}

/** RFC 6068 mailto: line breaks must be CRLF (%0D%0A). */
export function mailtoUrl(to: string, subject: string, body: string): string {
  const q = (s: string) => encodeURIComponent(s.replace(/\r?\n/g, "\r\n"));
  return `mailto:${to}?subject=${q(subject)}&body=${q(body)}`;
}

/** Contact channels that are correctly configured. */
export function contactChannels(contact = site.contact) {
  return {
    whatsapp: normaliseWhatsApp(contact.whatsapp),
    email: isEmail(contact.email) ? contact.email : null,
  };
}
