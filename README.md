# NFC review stand website

Brand showcase and quotation site for two physical products: an NFC review stand, and an NFC + QR stand.
It is **not** a shop. There is no cart, checkout, payment or account. Visitors request a quote, and the message opens in **WhatsApp or Gmail** for them to send.

Built with Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, three.js r187, React Three Fiber 9, drei 10 and GSAP 3.15 ScrollTrigger.

## Install and run

Requires Node 22.18+ (developed on 24.19).

```bash
npm install
npx playwright install chromium webkit firefox   # browsers for the end-to-end tests
cp .env.example .env.local                       # then fill in values

npm run dev                # http://localhost:3000 (logs a warning listing missing business config)
npm run build && npm start # production build and server
```

## Checks

| Command | What it does |
| --- | --- |
| `npx tsc --noEmit` | Type check |
| `npm run lint` | ESLint (Next + React Compiler rules) |
| `npm test` | Unit tests (`node --test`): config, quantity validation, enquiry text, WhatsApp/Gmail/mailto URL encoding, analytics privacy |
| `npm run check:clearance` | 3D phone never intersects a stand or the floor at any scroll position |
| `npx playwright test` | End-to-end tests. Builds two private copies (`.next-e2e` with test contact details, `.next-e2e-nocontact` with none) on ports 3200/3201. Your `.next` is never touched. |
| `node scripts/perf.mjs <label>` | Lab performance probe against a server on :3100 (`docs/perf`) |
| `npm run security` | npm audit (fails on high/critical), registry signatures/provenance, lockfile provenance + OSV.dev, asset-ingestion gate |
| `npm run sbom` | CycloneDX SBOM of production dependencies |

Playwright projects:
- Desktop: `chromium`, `firefox`, `webkit`.
- Emulated phones (not physical devices): `mobile-chromium` (Pixel 7), `mobile-webkit` (iPhone 14).
- `no-contact`: runs against the build with no contact details configured.

## Configuration

### Environment (`.env.example`)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp number in international format, digits only, e.g. `919812345678`. All WhatsApp links use it. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Mailbox that receives quote emails (Gmail compose and mailto). |
| `NEXT_PUBLIC_SITE_URL` | Production origin. **Indexing stays off until it is set** (noindex + `Disallow: /`). |
| `NEXT_PUBLIC_NOINDEX` | `true` on staging and previews keeps them out of search. |
| `NEXT_PUBLIC_GSC_VERIFICATION` | Search Console HTML-tag token. |
| `NEXT_PUBLIC_GA4_ID` | GA4 measurement ID (`G-…`). Analytics loads only when it is set. |
| `NEXT_PUBLIC_GA4_CONSENT_DEFAULT` | `denied` (default) or `granted`: GA4 analytics storage before any consent banner. Advertising signals are always denied. |
| `CSP_REPORT_ONLY` / `CSP_REPORT_URI` | Content-Security-Policy diagnostics: report-only mode (staging only), and a violation-report endpoint. |

All of these are public (they appear in the page). There are no secrets, no SMTP and no server-side storage.

### Brand, products and business details: `src/config/site.ts`

This file is the single source of truth. `null` or empty means "not supplied", and the site hides the item rather than inventing it. In development, missing essentials are logged as a warning.

- `brand`: name, logo, description.
- `contact`: WhatsApp and email. Read from the environment variables above; either can also be written here.
- `social`, `legal`: footer links and Organization `sameAs` (https only).
- `serviceArea`, `googleBusinessProfile`: local SEO. Leave `null` until confirmed; no location claims are made.
- `compatibility`, `customization` (`offered`, `options`), `delivery`: verified text only. `customization.offered: true` adds the branding question to the quote form.
- `demo.nfcUrl` / `demo.qrUrl`: live demo destinations, linked on product pages when set.
- `quote`: quantity presets, maximum quantity, business categories.
- `products[]`: id, name, tagline, summary, features, best-for, `seo` (title/description), verified `specs`, real photo `media` (src/alt/width/height) and `model`.

Provisional 3D sizes are in `src/components/three/dimensions.ts`. After changing them, run `npm run check:clearance`.

### Replacing the procedural stand with a real model

`products[].model` isn't wired yet. To use a GLB:
1. Compress it: `npx @gltf-transform/cli optimize in.glb public/models/nfc.glb --texture-compress webp`.
2. Load it in `src/components/three/Stand.tsx` with drei `useGLTF`, keeping the origin at the base's bottom centre and the card facing +z.
3. Update `STAND.tapY` and the card dimensions, then run `npm run check:clearance`.

### QR destinations

There are two different QR concepts:
- **On the physical NFC + QR stand**, the printed QR opens *the customer's* ordering page. That link is agreed during the quote, separately from their Google review link.
- **On this website**, the QR in the 3D and illustrated stands is **sample artwork** (not scannable) and is labelled as such.

Don't re-compress supplied QR print artwork.

## Quotation flow (WhatsApp / Gmail)

- `RequestQuote` (`src/components/quote/`) builds a structured message from: stand, quantity (presets or a custom amount, 1–100,000), business name, category, branding (if offered), delivery city and notes. A live preview shows the exact text.
- It opens in the **inline section** (`/#quote`, `/contact`) or in **one site-wide dialog**. Any element with `data-quote="nfc|nfc-qr|both|"` opens the dialog, and these work without JavaScript as plain links to `/#quote`:
  - `data-quote-qty="25|custom"` presets the quantity.
  - `data-quote-source="…"` labels the source in analytics.
- **Send via WhatsApp:** `https://wa.me/<number>?text=<urlencoded>` (official click-to-chat). The message is only sent if the visitor presses Send in WhatsApp.
- **Send via Gmail:** `https://mail.google.com/mail/?view=cm&to=…&su=…&body=…` (a prefilled draft).
  - Fallbacks: "Open in another email app" (RFC 6068 `mailto:` with CRLF line breaks), "Copy message" and "Copy email address".
- The site never claims an enquiry was sent, and stores nothing. With no contact details configured, the buttons are disabled with an explanation.
- Other ways in:
  - **Header:** a "Get a quote" link.
  - **Product CTAs:** "Request pricing" links, with that stand preselected.
  - **Bulk orders:** a bulk section with "Discuss bulk orders" (custom quantity).
  - **Floating WhatsApp button:** hidden over the hero and the NFC story.
  - **Footer:** WhatsApp and email links.

## Analytics

`src/lib/analytics.ts` pushes `view_product`, `select_product`, `open_quote`, `select_quantity`, `click_whatsapp`, `click_gmail`, `click_bulk_enquiry` and `complete_nfc_demo` to `window.dataLayer`, and to GA4 when configured.
- Only these properties are sent: `product`, `source`, `quantity_bucket`, `channel`. Never names, contact details or message text.
- Click events mean a contact link was clicked, **not** that a lead arrived.

## SEO

Pages: `/`, `/products`, `/products/nfc`, `/products/nfc-qr`, `/how-it-works`, `/businesses`, `/faq`, `/contact`.

Search setup is in [`docs/seo/README.md`](docs/seo/README.md):
- **Metadata and structured data:** per-page metadata via `pageMetadata()` in `src/lib/seo.ts`; JSON-LD (Organization, WebSite, WebPage, BreadcrumbList, and Product without offers or ratings).
- **Indexing and errors:** sitemap, robots, staging noindex, and real 404s.
- **Measurement:** the keyword map, plus Search Console and GA4 setup.

## Architecture

```
src/
  app/                 pages, layout (metadata, JSON-LD, dialog), sitemap, robots, OG image, icons, not-found
  proxy.ts             404 for unknown product ids (Next 16 "proxy", formerly middleware)
  config/site.ts       brand, products, contact, SEO settings (single source of truth)
  content/faq.ts       FAQ content shared by home and /faq
  lib/quote.ts         quote validation, message text, WhatsApp/Gmail/mailto URLs
  lib/analytics.ts     privacy-safe events
  lib/seo.ts           page metadata, route list, breadcrumbs
  components/
    layout/            header, footer, JSON-LD, GA4
    quote/             RequestQuote, QuoteDialog, FloatingWhatsApp
    product/           3D viewer, specs, gallery, technology, compatibility
    sections/          home sections (server components, except Showcase)
    three/             procedural Stand, Phone, Studio, artwork, warm-up, capability hooks
    three/story/       NFC story: timeline.ts, StoryCanvas, StoryExperience
e2e/  tests/  scripts/  docs/
```

**NFC story:**
- `story/timeline.ts` is a pure `pose(p)` for scroll progress p ∈ [0,1], and GSAP ScrollTrigger drives `p`.
- The stage is CSS-sticky and renders on demand.
- Without WebGL or with reduced motion, the page serves the static story, which is also what the server renders.

## Deployment

1. Set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER` and `NEXT_PUBLIC_CONTACT_EMAIL` (plus GA4/GSC if wanted) at **build time**. They are inlined into the client bundle.
2. Run `npm run build`, then deploy to Vercel or any Next.js host, or run `npm start` behind a proxy. Serve over https.
3. Fill in `src/config/site.ts`: brand, legal pages, verified specs and photos.
4. Smoke test: open a quote, check that WhatsApp and Gmail open with the right number and address, then submit the sitemap in Search Console.

Security: [SECURITY.md](SECURITY.md).
- **Headers:** a measured Content-Security-Policy, HSTS (https origins only), COOP/CORP, a strict Permissions-Policy, nosniff, DENY framing and a referrer policy, all in `src/lib/security-headers.ts`.
- **CI gates** in `.github/workflows`.
- **Production checklist, monitoring and incident response:** [docs/security/operations.md](docs/security/operations.md).
- **Audit and threat model:** [docs/security/audit.md](docs/security/audit.md).

## Known limitations

- **Placeholders:** brand, contact, domain, photos, specs and service area are all still placeholders, and the 3D models are procedural and provisional.
- **Contact links open apps; they don't confirm delivery.** WhatsApp or Gmail opening doesn't mean a message was sent. Gmail compose needs the visitor to be signed in to Gmail in that browser; otherwise use the mailto or copy fallbacks.
- **Mobile blocking time:** Lighthouse mobile (simulated 4× CPU) still shows about 2–3 s of TBT on pages that load three.js (see `docs/perf`). No physical-device or field data yet.
- **Firefox not tested here:** Playwright's Firefox can't launch on the development machine (OS policy, `spawn UNKNOWN`), so it is untested there.
