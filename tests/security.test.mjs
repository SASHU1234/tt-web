// Security unit tests: enquiry-link integrity, input handling, header/CSP policy. Run: npm test
// Special characters are built from code points so the source file itself stays plain ASCII.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildEnquiry,
  contactChannels,
  emptyQuote,
  enquirySubject,
  gmailComposeUrl,
  isEmail,
  mailtoUrl,
  MAX_LINK_LENGTH,
  validateQuote,
  whatsappUrl,
} from "../src/lib/quote.ts";
import { buildCsp, securityHeaders, svgHeaders } from "../src/lib/security-headers.ts";
import { checkAssets } from "../scripts/check-assets.mjs";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const ch = (...cps) => String.fromCodePoint(...cps);
const CRLF = ch(13, 10);
const LF = ch(10);
const TAMIL_TA = ch(0x0ba4);

const base = { ...emptyQuote("nfc", "5"), businessName: "Acme", city: "Chennai" };
const hostile = [
  "x&phone=0000000000&text=evil",
  "x?text=injected#frag",
  "a%0Abcc:evil@example.com",
  `${CRLF}Bcc: evil@example.com${CRLF}`,
  "javascript:alert(1)",
  "<script>alert(1)</script>",
  "https://evil.example/?a=b",
  "%26cc%3Devil%40example.com",
];

// ---------------------------------------------------------------- recipient integrity

test("WhatsApp: hostile text never changes the number or adds query parameters", () => {
  for (const evil of hostile) {
    const text = buildEnquiry({ ...base, businessName: evil, notes: evil }, false);
    const url = new URL(whatsappUrl("919812345678", text));
    assert.equal(url.origin + url.pathname, "https://wa.me/919812345678", evil);
    assert.deepEqual([...url.searchParams.keys()], ["text"], evil);
    assert.equal(url.searchParams.get("text"), text, evil);
  }
});

test("Gmail: hostile text never changes the recipient or adds cc/bcc", () => {
  for (const evil of hostile) {
    const q = { ...base, businessName: evil, notes: evil };
    const url = new URL(gmailComposeUrl("quotes@example.com", enquirySubject(q), buildEnquiry(q, false)));
    assert.equal(url.hostname, "mail.google.com");
    assert.deepEqual([...url.searchParams.keys()], ["view", "fs", "to", "su", "body"], evil);
    assert.equal(url.searchParams.get("to"), "quotes@example.com", evil);
  }
});

test("mailto: header injection is impossible (subject has no line breaks, everything encoded)", () => {
  for (const evil of hostile) {
    const q = { ...base, businessName: evil, notes: evil };
    const url = mailtoUrl("quotes@example.com", enquirySubject(q), buildEnquiry(q, false));
    const [addr, query] = url.slice("mailto:".length).split("?");
    assert.equal(addr, "quotes@example.com", evil);
    assert.deepEqual(query.split("&").map((p) => p.split("=")[0]), ["subject", "body"], evil);
    const subject = decodeURIComponent(query.split("&")[0].slice("subject=".length));
    assert.equal(subject.includes(ch(13)) || subject.includes(LF), false, evil);
    assert.doesNotMatch(url, /[\s<>"]/, evil);
  }
});

test("configured email: URL-significant characters are rejected, real addresses accepted", () => {
  for (const ok of ["quotes@example.com", "first.last+quotes@example.co.in", "hello@xn--80ak6aa92e.com"]) assert.ok(isEmail(ok), ok);
  for (const bad of ["a@b.co?bcc=evil%40x.com", "a@b.co&cc=x@y.z", "a%40b@c.co", "a@b", "a b@c.co", `a@b.co${LF}Bcc:x@y.z`, "a@b.co#x", "<a@b.co>", "a@-b.co"])
    assert.equal(isEmail(bad), false, bad);
  assert.equal(contactChannels({ whatsapp: "919812345678", email: "a@b.co?bcc=evil%40x.com" }).email, null);
});

// ---------------------------------------------------------------- input handling

test("Tamil and other scripts survive unchanged, including ZWJ/ZWNJ", () => {
  const name = `${ch(0x0b9a, 0x0bc6, 0x0ba9, 0x0bcd, 0x0ba9, 0x0bc8)} ${ch(0x0b95, 0x0bbe, 0x0baa, 0x0bbf, 0x200d, 0x0b95, 0x200c)} Caf${ch(0xe9)}`;
  assert.ok(buildEnquiry({ ...base, businessName: name }, false).includes(`Business Name: ${name}`));
});

test("lone surrogates are replaced instead of crashing link encoding", () => {
  const q = { ...base, businessName: `Bad${String.fromCharCode(0xd800)}Name`, notes: `x${String.fromCharCode(0xdc00)}y` };
  assert.doesNotThrow(() => whatsappUrl("919812345678", buildEnquiry(q, false)));
  assert.ok(buildEnquiry(q, false).includes(`Business Name: Bad${ch(0xfffd)}Name`));
});

test("bidi override, C1 and separator characters cannot reorder or break the message", () => {
  const text = buildEnquiry({ ...base, businessName: `abc${ch(0x202e)}dcb${ch(0x2066)}x${ch(0x2069)}`, city: `a${ch(0x85)}b${ch(0x2028)}c` }, false);
  for (const cp of [0x202a, 0x202e, 0x2066, 0x2069, 0x85, 0x2028]) assert.equal(text.includes(ch(cp)), false, cp.toString(16));
  assert.ok(text.includes("Delivery City: a b c"));
});

test("allowlists: product, category and branding values outside the UI options are rejected", () => {
  assert.ok(validateQuote({ ...base, product: "premium" }).product);
  assert.ok(validateQuote({ ...base, category: "<img src=x>" }).category);
  assert.ok(validateQuote({ ...base, branding: "maybe" }).branding);
  assert.deepEqual(validateQuote({ ...base, category: `Caf${ch(0xe9)}`, branding: "yes" }), {});
});

test("oversized input is rejected; maximum-length multibyte text is flagged as too long for a link", () => {
  assert.ok(validateQuote({ ...base, notes: "x".repeat(801) }).notes);
  const big = { ...base, businessName: TAMIL_TA.repeat(120), city: TAMIL_TA.repeat(80), notes: TAMIL_TA.repeat(800) };
  assert.deepEqual(validateQuote(big), {});
  assert.ok(whatsappUrl("919812345678", buildEnquiry(big, false)).length > MAX_LINK_LENGTH);
});

// ---------------------------------------------------------------- headers / CSP

const prod = { production: true, siteUrl: "https://www.example.com", ga4Id: undefined };

test("CSP: no eval, no wildcards, no frames/objects/workers, no external origins without GA4", () => {
  const csp = buildCsp(prod);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(csp, /(^|\s)\*(\s|;|$)|https:\/\/\*|http:/);
  for (const d of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'", "worker-src 'none'", "style-src 'self'", "img-src 'self'", "connect-src 'self'"])
    assert.ok(csp.includes(d), d);
  assert.doesNotMatch(csp, /https:\/\//); // no third-party origins at all
  assert.doesNotMatch(csp, /upgrade-insecure-requests/); // breaks WebKit on http staging; HSTS covers transport
});

test("CSP: GA4 adds only Google's documented hosts; invalid IDs add nothing", () => {
  assert.match(buildCsp({ ...prod, ga4Id: "G-ABC123" }), /script-src 'self' 'unsafe-inline' https:\/\/www\.googletagmanager\.com;/);
  assert.doesNotMatch(buildCsp({ ...prod, ga4Id: "G-ABC; script-src *" }), /googletagmanager/);
});

test("headers: HSTS only for an https production origin; dev allows eval for React tooling", () => {
  const keys = (env) => securityHeaders(env).map((h) => h.key);
  assert.ok(keys(prod).includes("Strict-Transport-Security"));
  assert.ok(!keys({ ...prod, siteUrl: "http://localhost:3000" }).includes("Strict-Transport-Security"));
  assert.ok(!keys({ ...prod, siteUrl: undefined }).includes("Strict-Transport-Security"));
  assert.match(buildCsp({ ...prod, production: false }), /'unsafe-eval'/);
  assert.equal(securityHeaders({ ...prod, cspReportOnly: "true" })[0].key, "Content-Security-Policy-Report-Only");
  const hsts = securityHeaders(prod).find((h) => h.key === "Strict-Transport-Security").value;
  assert.doesNotMatch(hsts, /includeSubDomains|preload/);
});

// ---------------------------------------------------------------- asset ingestion gate

function glb(json) {
  const body = Buffer.from(JSON.stringify(json));
  const pad = Buffer.alloc((4 - (body.length % 4)) % 4, 0x20);
  const chunk = Buffer.concat([body, pad]);
  const header = Buffer.alloc(20);
  header.write("glTF", 0, "latin1");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + chunk.length, 8);
  header.writeUInt32LE(chunk.length, 12);
  header.write("JSON", 16, "latin1");
  return Buffer.concat([header, chunk]);
}

test("asset gate: accepts clean artwork; rejects scripted SVG, disguised files, unsafe models and stray files", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "assets-"));
  await writeFile(path.join(dir, "clean.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4" fill="#000"/></svg>');
  await writeFile(path.join(dir, "ga4-init.js"), "// allowed same-origin script");
  await writeFile(path.join(dir, "evil.svg"), '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><image href="https://evil.example/x.png"/></svg>');
  await writeFile(path.join(dir, "photo.png"), "not really a png");
  await writeFile(path.join(dir, "notes.html"), "<p>hi</p>");
  await writeFile(path.join(dir, "ok.glb"), glb({ asset: { version: "2.0" } }));
  await writeFile(path.join(dir, "remote.glb"), glb({ asset: { version: "2.0" }, buffers: [{ uri: "https://evil.example/b.bin", byteLength: 4 }], extensionsUsed: ["KHR_draco_mesh_compression"] }));
  // Bypasses found in the Phase 9 audit: namespace-prefixed elements and character-reference encoding.
  await writeFile(path.join(dir, "prefixed.svg"), '<svg xmlns="http://www.w3.org/2000/svg" xmlns:h="http://www.w3.org/1999/xhtml"><h:script>alert(1)</h:script></svg>');
  await writeFile(path.join(dir, "encoded.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><a><set attributeName="href" to="java&#x09;script&#58;alert(1)"/></a></svg>');
  await mkdir(path.join(dir, "sub"));
  await writeFile(path.join(dir, "sub", "ga4-init.js"), "// only the root copy is allowed");
  const errors = (await checkAssets(dir)).join("\n");
  assert.doesNotMatch(errors, /clean\.svg|^ga4-init\.js|ok\.glb/m);
  for (const expected of [/evil\.svg: SVG contains <script>/, /evil\.svg: SVG contains an inline event handler/, /evil\.svg: SVG references an external resource/, /photo\.png: contents do not match/, /notes\.html: file type/, /remote\.glb: model references external files/, /remote\.glb: model needs a Draco/, /prefixed\.svg: SVG contains <script>/, /encoded\.svg: SVG contains a javascript: URL/, /sub.ga4-init\.js: file type/])
    assert.match(errors, expected);
});

test("headers: SVG files opened directly are sandboxed, so any script in them cannot run", () => {
  const csp = svgHeaders.find((h) => h.key === "Content-Security-Policy").value;
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /(^|; )sandbox($|;)/);
  assert.doesNotMatch(csp, /script-src/);
});
