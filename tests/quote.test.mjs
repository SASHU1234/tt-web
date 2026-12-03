// Run: npm test   (node --test; Node >= 22.18 strips TS types natively)
import { test } from "node:test";
import assert from "node:assert/strict";
import { products, site, safeUrl, missingConfig } from "../src/config/site.ts";
import {
  buildEnquiry,
  contactChannels,
  emptyQuote,
  enquirySubject,
  gmailComposeUrl,
  mailtoUrl,
  normaliseWhatsApp,
  parseQuantity,
  validateQuote,
  whatsappUrl,
} from "../src/lib/quote.ts";
import { track, quantityBucket } from "../src/lib/analytics.ts";

const filled = {
  ...emptyQuote("nfc-qr", "25"),
  businessName: "Corner Café & Bar",
  category: "Café",
  city: "Chennai",
  notes: "Two outlets\nNeed by 15 Dec",
};

// ---------------------------------------------------------------- configuration

test("config: two product variants with unique ids and no public pricing", () => {
  assert.deepEqual(products.map((p) => p.id), ["nfc", "nfc-qr"]);
  for (const p of products) {
    assert.equal("price" in p, false);
    assert.ok(p.name && p.summary && p.features.length);
  }
  assert.equal("currency" in site, false);
  assert.equal("orderUrl" in site, false);
});

test("config: missing essentials are reported for the development warning", () => {
  const missing = missingConfig({ ...site, contact: { whatsapp: null, email: null } });
  assert.ok(missing.some((m) => m.startsWith("contact.whatsapp")));
  assert.ok(missing.some((m) => m.startsWith("contact.email")));
  const ok = missingConfig({ ...site, brand: { ...site.brand, name: "Acme" }, url: "https://acme.example", contact: { whatsapp: "919812345678", email: "a@acme.example" } });
  assert.deepEqual(ok, []);
});

test("config: safeUrl accepts https only", () => {
  assert.equal(safeUrl("https://example.com/x"), "https://example.com/x");
  assert.equal(safeUrl("http://example.com"), null);
  assert.equal(safeUrl("javascript:alert(1)"), null);
});

// ---------------------------------------------------------------- quantity and validation

test("quantity: whole numbers from 1 to the configured maximum", () => {
  for (const ok of ["1", "25", " 7 ", String(site.quote.maxQuantity)]) assert.notEqual(parseQuantity(ok), null, ok);
  for (const bad of ["", "0", "-1", "1.5", "1e3", "abc", "10 0", String(site.quote.maxQuantity + 1)])
    assert.equal(parseQuantity(bad), null, bad);
});

test("validation: stand and quantity are required; text lengths are capped", () => {
  const e = validateQuote(emptyQuote());
  assert.ok(e.product && e.quantity);
  assert.deepEqual(validateQuote(filled), {});
  assert.ok(validateQuote({ ...filled, notes: "x".repeat(801) }).notes);
  assert.ok(validateQuote({ ...filled, businessName: "x".repeat(121) }).businessName);
});

// ---------------------------------------------------------------- message text

test("enquiry text follows the agreed structure", () => {
  assert.equal(
    buildEnquiry(filled, false),
    [
      "Hello, I would like to request a quotation.",
      "",
      "Product: NFC + QR",
      "Quantity: 25",
      "Business Name: Corner Café & Bar",
      "Business Category: Café",
      "Delivery City: Chennai",
      "Additional Requirements: Two outlets\nNeed by 15 Dec",
      "",
      "Please share the pricing and delivery details.",
    ].join("\n"),
  );
});

test("enquiry text: branding line only when branding is offered; blanks say 'Not specified'", () => {
  const q = { ...emptyQuote("both", "5"), branding: "yes" };
  assert.match(buildEnquiry(q, true), /Custom Branding: Yes/);
  assert.doesNotMatch(buildEnquiry(q, false), /Custom Branding/);
  const text = buildEnquiry(q, false);
  assert.match(text, /Product: Both \(NFC Only and NFC \+ QR\)/);
  assert.match(text, /Business Name: Not specified/);
  assert.match(text, /Additional Requirements: None/);
});

test("enquiry text strips control characters but keeps line breaks in notes", () => {
  const text = buildEnquiry({ ...filled, businessName: "Bad\u0000Name\u0007", notes: "a\u0001\nb" }, false);
  assert.match(text, /Business Name: Bad Name/);
  assert.match(text, /Additional Requirements: a \nb/);
});

test("subject names the stand, quantity and business", () => {
  assert.equal(enquirySubject(filled), "Quotation request NFC + QR × 25 — Corner Café & Bar");
});

// ---------------------------------------------------------------- WhatsApp

test("WhatsApp number is normalised to international digits (click-to-chat rules)", () => {
  assert.equal(normaliseWhatsApp("+91 98123 45678"), "919812345678");
  assert.equal(normaliseWhatsApp("0091-98123-45678"), "919812345678");
  assert.equal(normaliseWhatsApp("(+1) 555-123-4567"), "15551234567");
  for (const bad of [null, "", "098123456", "12345", "+91 98123 45678 99999"]) assert.equal(normaliseWhatsApp(bad), null, String(bad));
});

test("WhatsApp URL targets the configured number and round-trips the message", () => {
  const text = buildEnquiry(filled, false);
  const url = whatsappUrl("919812345678", text);
  assert.ok(url.startsWith("https://wa.me/919812345678?text="));
  assert.doesNotMatch(url, /[\s\n&](?!.*text=)/); // no raw whitespace
  assert.match(url, /%0A/); // line breaks encoded
  assert.match(url, /Caf%C3%A9%20%26%20Bar/); // é and & encoded
  assert.equal(new URL(url).searchParams.get("text"), text);
});

// ---------------------------------------------------------------- Gmail / mailto

test("Gmail compose URL carries recipient, subject and body intact", () => {
  const body = buildEnquiry(filled, false);
  const subject = enquirySubject(filled);
  const url = new URL(gmailComposeUrl("quotes@example.com", subject, body));
  assert.equal(url.origin + url.pathname, "https://mail.google.com/mail/");
  assert.equal(url.searchParams.get("view"), "cm");
  assert.equal(url.searchParams.get("to"), "quotes@example.com");
  assert.equal(url.searchParams.get("su"), subject);
  assert.equal(url.searchParams.get("body"), body);
});

test("mailto URL follows RFC 6068: CRLF line breaks, everything percent-encoded", () => {
  const body = buildEnquiry(filled, false);
  const url = mailtoUrl("quotes@example.com", "A & B?", body);
  assert.ok(url.startsWith("mailto:quotes@example.com?subject=A%20%26%20B%3F&body="));
  assert.match(url, /%0D%0A/);
  assert.doesNotMatch(url, /[ \n]/);
  const decoded = decodeURIComponent(url.split("&body=")[1]);
  assert.equal(decoded, body.replace(/\n/g, "\r\n"));
});

test("contact channels ignore invalid configuration", () => {
  assert.deepEqual(contactChannels({ whatsapp: null, email: null }), { whatsapp: null, email: null });
  assert.deepEqual(contactChannels({ whatsapp: "12", email: "not-an-email" }), { whatsapp: null, email: null });
  assert.deepEqual(contactChannels({ whatsapp: "+91 98123 45678", email: "hi@example.com" }), {
    whatsapp: "919812345678",
    email: "hi@example.com",
  });
});

// ---------------------------------------------------------------- analytics privacy

test("analytics only forwards whitelisted, non-personal properties", () => {
  const pushed = [];
  globalThis.window = { dataLayer: pushed, dispatchEvent() {} };
  try {
    track("click_whatsapp", { product: "nfc", source: "header", channel: "whatsapp", businessName: "Secret", message: "hi", email: "a@b.co" });
    assert.deepEqual(pushed, [{ event: "click_whatsapp", product: "nfc", source: "header", channel: "whatsapp" }]);
  } finally {
    delete globalThis.window;
  }
  assert.equal(quantityBucket(3), "1-4");
  assert.equal(quantityBucket(250), "100+");
});
