import { test, expect, type APIRequestContext } from "@playwright/test";
import { products } from "../src/config/site.ts";
import { routes } from "../src/lib/seo.ts";
import { TEST_SITE } from "./constants";

// Raw server HTML (no JavaScript) is what crawlers see first — these tests read it directly.
const html = async (request: APIRequestContext, path: string) => {
  const res = await request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};
const meta = (doc: string, re: RegExp) => doc.match(re)?.[1] ?? null;
const titleOf = (doc: string) => meta(doc, /<title>([^<]*)<\/title>/);
const descOf = (doc: string) => meta(doc, /<meta name="description" content="([^"]*)"/);
const canonicalOf = (doc: string) => meta(doc, /<link rel="canonical" href="([^"]*)"/);

test.describe("SEO regression", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "server HTML checks are browser-independent; run once");
  test("every indexable route: 200, unique title and description, self canonical, one h1, OG + Twitter tags", async ({ request }) => {
    const titles = new Set<string>();
    const descs = new Set<string>();
    for (const r of routes) {
      const doc = await html(request, r.path);
      const title = titleOf(doc)!;
      const desc = descOf(doc)!;
      expect(title, r.path).toBeTruthy();
      expect(title.length, `${r.path} title length`).toBeLessThanOrEqual(80);
      expect(desc.length, `${r.path} description length`).toBeGreaterThan(60);
      expect(titles.has(title), `duplicate title ${title}`).toBe(false);
      expect(descs.has(desc), `duplicate description on ${r.path}`).toBe(false);
      titles.add(title);
      descs.add(desc);
      expect(canonicalOf(doc), r.path).toBe(r.path === "/" ? TEST_SITE : `${TEST_SITE}${r.path}`);
      expect((doc.match(/<h1[\s>]/g) ?? []).length, `${r.path} h1 count`).toBe(1);
      expect(doc, r.path).toContain('property="og:title"');
      expect(doc, r.path).toContain('property="og:image"');
      expect(doc, r.path).toContain('name="twitter:card"');
      expect(doc, r.path).not.toContain('name="keywords"');
      expect(doc, r.path).toMatch(/<meta name="robots" content="index, follow"/);
      expect(doc, r.path).toContain('<html lang="en-IN"');
    }
  });

  test("sitemap lists exactly the indexable routes, all live; robots points to it", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual(routes.map((r) => new URL(r.path, TEST_SITE).toString()).sort());
    expect(xml).not.toContain("<priority>");
    for (const loc of locs) expect((await request.get(new URL(loc).pathname)).status(), loc).toBe(200);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain(`Sitemap: ${TEST_SITE}/sitemap.xml`);
    expect(robots).not.toMatch(/Disallow: \/\s*$/m);
  });

  test("search-critical content is in the initial HTML, not only in WebGL", async ({ request }) => {
    const home = await html(request, "/");
    for (const text of [
      "One tap. A simpler way to review.",
      "NFC Only",
      "NFC + QR",
      "From a tap to a review page in seconds.", // static story rendered on the server
      "Restaurants",
      "Retail stores",
      "Get a quote",
      "/products/nfc",
      "/products/nfc-qr",
      "Do customers need an app?",
    ])
      expect(home, text).toContain(text.replace("&", "&amp;"));
    for (const p of products) {
      const doc = await html(request, `/products/${p.id}`);
      expect(doc).toContain(p.summary);
      for (const f of p.features) expect(doc).toContain(f.replace(/'/g, "&#x27;"));
    }
    expect(await html(request, "/how-it-works")).toContain("iPhone XS and later");
  });

  test("structured data: Organization, WebSite, WebPage, BreadcrumbList, Product — no offers, ratings or reviews", async ({ request }) => {
    const ld = (doc: string) =>
      [...doc.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
        const j = JSON.parse(m[1]);
        return j["@graph"] ?? [j];
      });
    const home = ld(await html(request, "/"));
    const types = home.map((n) => n["@type"]);
    expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "WebPage", "Product"]));
    const page = ld(await html(request, "/products/nfc-qr"));
    const crumb = page.find((n) => n["@type"] === "WebPage").breadcrumb;
    expect(crumb.itemListElement.map((i: { name: string }) => i.name)).toEqual(["Home", "Products", "NFC + QR stand"]);
    for (const n of [...home, ...page]) {
      const s = JSON.stringify(n);
      for (const banned of ['"offers"', '"aggregateRating"', '"review"', '"LocalBusiness"', '"address"']) expect(s).not.toContain(banned);
    }
    expect(page.filter((n) => n["@type"] === "Product")).toHaveLength(1);
  });

  test("404s: unknown pages and unknown product ids return 404 with noindex", async ({ request }) => {
    for (const path of ["/does-not-exist", "/products/gold-edition", "/api/enquiry"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(404);
    }
    expect(await (await request.get("/does-not-exist")).text()).toMatch(/<meta name="robots" content="noindex/);
  });

  test("brand icons and Open Graph image are served", async ({ request }) => {
    expect((await request.get("/icon.svg")).status()).toBe(200);
    const og = await request.get("/opengraph-image");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toBe("image/png");
  });

  test("internal links on every page resolve", async ({ request }) => {
    const seen = new Set<string>();
    for (const r of routes) {
      const doc = await html(request, r.path);
      for (const [, href] of doc.matchAll(/<a[^>]+href="(\/[^"#]*)/g)) seen.add(href || "/");
    }
    for (const href of seen) expect((await request.get(href)).status(), href).toBe(200);
  });
});
