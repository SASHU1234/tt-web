# SEO architecture and audit

Status: implemented in code. Not indexed: the site has no production domain yet, and nothing has been submitted to Search Console. No ranking outcome is implied.

## 1. Initial audit (before this phase)

| Area | Finding |
| --- | --- |
| Routes | Only 3 indexable URLs (`/`, `/products/nfc`, `/products/nfc-qr`). Navigation was fragment anchors on the home page, so there were no pages for how-it-works, businesses, FAQ or contact. |
| Metadata | No title template. Open Graph lived on the root only, and pages overriding `openGraph` lost the image. Twitter card was `summary` with no image. |
| Canonical / domain | Canonical, sitemap and OG URLs fell back to `http://localhost:3000` when `NEXT_PUBLIC_SITE_URL` was unset, and there was no staging noindex control. |
| robots.txt | Disallowed `/api/`, a route removed in Phase 6. |
| Sitemap | Sent `priority`/`changefreq`, which Google ignores. Product pages only. |
| Structured data | Product only. No Organization, WebSite, WebPage or BreadcrumbList. |
| Brand assets | The favicon was the create-next-app default (the Next.js logo). No OG image. |
| 404s | Unknown product ids streamed **200** on the first request (a soft 404, caused by the Cache Components shell). Default unbranded 404 page. |
| Header contrast | The transparent header over light sub-pages put white text on paper (contrast 1.02). Found by Lighthouse; fixed. |
| WebGL | Search-critical text was already server-rendered (static story fallback, products, FAQ). The 3D canvases are `aria-hidden` decoration. |
| Images | No product photos exist yet. The illustrations are inline SVG with `role="img"` and labels. |
| Local SEO | No confirmed service area, address or Google Business Profile. |
| Analytics | `dataLayer` events only. No GA4 or Search Console hooks. |

## 2. Search intent and keyword-to-page mapping

There was no keyword tool access, so this mapping has **no search volumes or difficulty scores**. Live results were checked with a US-only web search:
- Marketplaces (IndiaMART, Flipkart, Etsy, Alibaba) and small direct-to-consumer brands dominate.
- Most competitors print a QR code only as a backup *review* link. This brand's NFC + QR stand differs: its QR opens an *ordering* page.

Chennai and India are provisional targets. Until the service area is confirmed, no city claims or location pages are published.

| Intent | Example queries | Target page |
| --- | --- | --- |
| Commercial (brand + category) | NFC Google review stand · Google review tap card | `/` |
| Commercial / comparison | Google review NFC card · Google review stand · NFC vs QR review stand | `/products` |
| Commercial (product) | NFC review stand · tap-to-review stand · NFC review card for retail shops | `/products/nfc` |
| Commercial (product) | Google review QR stand · NFC and QR ordering stand · review stand with QR menu | `/products/nfc-qr` |
| Informational | how do Google review NFC cards work · which phones read NFC tags · contactless customer feedback | `/how-it-works` |
| Industry / commercial | Google review stand for restaurants / cafés / retail / salons / hotels / clinics / showrooms | `/businesses` (one section each, `#restaurants` …) |
| Bulk | bulk NFC review cards · review stands for multiple locations | `/businesses#bulk`, home `#bulk` |
| Custom branding | custom branded NFC review cards | `/businesses` (section appears only when `site.customization.offered`) |
| Informational (FAQ) | do customers need an app · how to set up Google review link | `/faq` |
| Local (provisional) | NFC review card India · Google review card Chennai | `/contact` and home, **only after** `site.serviceArea` is confirmed |

To avoid cannibalisation, each query group has one target page. Home links to `/products` and `/faq` instead of repeating their full content: it shows the first 5 FAQs, not all of them.

## 3. Indexable routes, titles and descriptions

The layout template appends ` | {brand}` to page titles. Home uses an absolute title.

| Route | Title | Meta description |
| --- | --- | --- |
| `/` | {brand} — NFC Google review stands for businesses | Countertop stands with an NFC tag that opens your Google review page in one tap — plus an NFC + QR version that also opens your ordering page. Request a quote on WhatsApp or by email. |
| `/products` | NFC Google review stands: NFC Only and NFC + QR | Compare the two stands. NFC Only opens your Google review page with a tap; NFC + QR adds a printed QR code for your ordering page. Pricing is quoted per order. |
| `/products/nfc` | NFC Only Google review stand | A countertop stand with an NFC tag that opens your Google review page when customers tap their phone. No app needed. Request a quote on WhatsApp or by email. |
| `/products/nfc-qr` | NFC + QR stand for Google reviews and QR ordering | One stand, two jobs: tap to open your Google review page, scan the printed QR code to open your ordering page. Separate links for each. Request a quote. |
| `/how-it-works` | How NFC Google review stands work | Set-up in four steps, what customers see when they tap, how NFC and QR codes work, and which phones read the tag. |
| `/businesses` | Google review stands for restaurants, retail, salons and hotels | Where an NFC review stand fits in restaurants, cafés, retail stores, salons, hotels, clinics and showrooms — which stand to choose, where to place it, and ordering for several locations. |
| `/faq` | NFC review stand FAQ | Answers about how the stands work, which phones read them, setting up your Google review link, QR ordering, branding, bulk orders and getting a quote. |
| `/contact` | Contact and quotes | Request a quotation for {brand} NFC review stands on WhatsApp or by email — single stands or orders for several locations. |

Google may rewrite titles and snippets (Search Central, "Title links" and "Snippets").
Every page has a self-referencing canonical, Open Graph and Twitter tags (`summary_large_image`), and `index, follow` once indexable. There is no `meta keywords`.

Not created, on purpose:
- **Separate industry pages:** there's no industry-specific information yet, so each would be a thin doorway page. Industries are sections on `/businesses`.
- **"About":** no verified brand story.
- **Standalone bulk page:** too thin; it is a section on `/businesses` and home.
- **City pages:** the service area isn't confirmed.

## 4. Heading structure

| Page | h1 | h2 sections |
| --- | --- | --- |
| `/` | One tap. A simpler way to review. | How it works (story; static fallback: "From a tap to a review page in seconds.") · Two stands. Same one-tap review. (h3 = product) · Compare · Set up once. Works on every tap. (h3 steps, QR ordering) · Wherever customers finish their visit. · Ordering for several locations? (h3) · Get a quote. · Questions · Make the review one tap away. |
| `/products` | NFC Google review stands | NFC Only · NFC + QR (articles) · Compare · Before you choose |
| `/products/[id]` | {name} stand | Specifications · How the technology works (h3 NFC/QR) · Phone compatibility · Not sure which stand? · Photos (when supplied) |
| `/how-it-works` | How NFC Google review stands work | Set up once… (h3 steps) · What your customer sees · How the technology works · Phone compatibility · Choosing a stand |
| `/businesses` | NFC review stands for every kind of counter | Restaurants and cafés · Retail stores · Salons · Hotels · Clinics · Showrooms · Asking for reviews the fair way · (Custom branding) · Ordering for several locations? |
| `/faq` | Questions about NFC review stands | (questions as `<details>/<summary>`) |
| `/contact` | Contact {brand} | Get a quote. |

## 5. Structured data

| Type | Where | Notes |
| --- | --- | --- |
| Organization | every page | name, url, description; `email`/`contactPoint`/`logo`/`sameAs` only when configured. **No address.** |
| WebSite | every page | publisher → Organization |
| WebPage | every page | `inLanguage`, `isPartOf`; BreadcrumbList on all non-home pages |
| Product | `/`, `/products`, `/products/[id]` | name, description, url, brand, manufacturer; images/specs only when supplied. **No `offers`, price, availability, `aggregateRating` or `review`.** |
| LocalBusiness | — | Not used: no verified address or Google Business Profile. |
| FAQPage | — | Not used: Google stopped showing FAQ rich results (Search Central changelog, May 2026). The answers are plain HTML. |

**Rich-result eligibility:** Google product snippets require one of `review`, `aggregateRating` or `offers`. The site publishes none of these honestly (no fixed prices, no genuine reviews), so the product pages are **not eligible** for product rich results.
Schema.org validity is checked separately. The Schema.org Markup Validator reports `/products/nfc-qr` with **0 errors and 0 warnings** (WebPage + BreadcrumbList, Product; Organization and WebSite are nested by `@id`). The Google Rich Results Test needs a public URL and wasn't run.

## 6. Sitemap and robots

- `/sitemap.xml`: every route in `src/lib/seo.ts → routes`, absolute canonical URLs, no `priority`/`changefreq`/`lastmod`. It is empty while the site isn't indexable.
- `/robots.txt`: in production `Allow: /` plus `Sitemap:`. When `NEXT_PUBLIC_SITE_URL` is unset or `NEXT_PUBLIC_NOINDEX=true`, it returns `Disallow: /` and every page gets `noindex`.
- 404s: unknown URLs and unknown product ids return a real **404** (product ids through `src/proxy.ts`), with `noindex`.
- Redirects: none needed, because no public page URL was replaced. The removed `/api/enquiry` returns 404.

## 7. Image SEO (ready for real photos)

- Put photos in `public/media/` with descriptive names, e.g. `public/media/nfc-qr-google-review-stand-front.webp` (`src: "/media/nfc-qr-google-review-stand-front.webp"`), then list them in `products[].media` with `alt`, `width` and `height`. Not `public/products/`: the proxy returns 404 for every file under `/products/`.
- `next/image` serves AVIF/WebP (`next.config.ts → images.formats`) at responsive `sizes`. The first gallery image is `preload`ed; the rest lazy-load. Photos also feed Product `image` in JSON-LD and the no-WebGL fallback.
- The Open Graph image is a generated brand card (`src/app/opengraph-image.tsx`). Once photos exist, pass `image` to `pageMetadata()` on product pages.
- **Don't** re-compress or resize supplied QR artwork. Keep printed QR files lossless (PNG/SVG).

## 8. Search Console and GA4 setup (manual)

1. Deploy with `NEXT_PUBLIC_SITE_URL=https://your-domain` (https), and **don't** set `NEXT_PUBLIC_NOINDEX`.
2. Search Console → Add property → **URL prefix** `https://your-domain/` → **HTML tag**. Copy only the `content="…"` value into `NEXT_PUBLIC_GSC_VERIFICATION`, redeploy, then press Verify. A **Domain** property verified by DNS TXT record also works and needs no code.
3. Sitemaps → submit `https://your-domain/sitemap.xml`.
4. URL Inspection → test `/` and one product page live, and check that the rendered HTML includes the product text.
5. GA4: create a property and web data stream, copy the `G-…` ID into `NEXT_PUBLIC_GA4_ID`, and redeploy. Events forwarded: `view_product`, `select_product`, `open_quote`, `select_quantity`, `click_whatsapp`, `click_gmail`, `click_bulk_enquiry`, `complete_nfc_demo`.
   - Only these non-personal properties are sent: `product`, `source`, `quantity_bucket`, `channel`.
   - `click_whatsapp` and `click_gmail` mean the link was clicked, **not** that a lead arrived. Mark them as key events only with that caveat.
   - Advertising signals are denied by default. Add a consent banner if your audience's jurisdiction requires one.
6. Organic landing pages: GA4 → Reports → Engagement → Landing page, filtered by Session default channel group = Organic Search. Link Search Console in GA4 (Admin → Product links) for query data.

## 9. Missing configuration

- Brand name and logo.
- `NEXT_PUBLIC_SITE_URL`, which is required for indexing.
- WhatsApp number and email.
- Confirmed service area.
- Google Business Profile URL.
- Social profile URLs.
- Product photos, specs and dimensions.
- Custom branding options.
- GSC token and GA4 ID.

## 10. Recommendations not implemented

- Add an About page once there is a real brand story, people and location.
- After the service area is confirmed, add **one** service-area paragraph and, if eligible, a Google Business Profile with LocalBusiness markup. Don't build per-city pages.
- Publish guides only where they're genuinely useful, e.g. "How to find your Google review link" (no Google-affiliation claims).
- Reduce mobile blocking time on 3D pages: skip the hero canvas on low-end devices (see `docs/perf`).
- After launch, track Search Console coverage and Core Web Vitals (field data). The lab numbers here are not real-user data.
