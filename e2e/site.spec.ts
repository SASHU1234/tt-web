import { test, expect } from "@playwright/test";
import { products } from "../src/config/site.ts";
import { TEST_EMAIL, TEST_SITE, TEST_WHATSAPP } from "./constants";
import { expectCaption, fillQuote, hasWebGL, installFrameLog, open, pick, quoteDialog, storyTo, watchErrors } from "./helpers";

test.describe("SEO and platform", () => {
  test("one h1, title, canonical and Open Graph", async ({ page }) => {
    await open(page, "/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page).toHaveTitle(/NFC Google review stands/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${TEST_SITE}`);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /NFC/);
    // Structured data is covered in seo.spec.ts.
  });

  test("sitemap lists home and product pages; robots and security headers", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    for (const path of ["/", ...products.map((p) => `/products/${p.id}`)]) expect(xml).toContain(`<loc>${new URL(path, TEST_SITE)}</loc>`);
    expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap:");
    const h = (await request.get("/")).headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("removed commerce endpoint no longer exists", async ({ request }) => {
    expect((await request.get("/api/enquiry")).status()).toBe(404);
    expect((await request.post("/api/enquiry", { data: { variant: "nfc" } })).status()).toBe(404);
  });

  test("no cart, checkout, payment or public price language anywhere", async ({ page }) => {
    for (const path of ["/", ...products.map((p) => `/products/${p.id}`)]) {
      await open(page, path);
      const text = (await page.locator("body").innerText()).toLowerCase();
      // ("at checkout" in the retail use case is a shop counter, so match purchase-flow phrases instead)
      for (const word of ["add to cart", "buy now", "go to checkout", "proceed to checkout", "order now", "pay now", "price on request", "₹", "in stock", "coupon"])
        expect(text, `${path} contains “${word}”`).not.toContain(word);
    }
  });

  test("loads without console or page errors", async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, "/");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });
});

test.describe("navigation", () => {
  for (const [label, path, h1] of [
    ["Products", "/products", "NFC Google review stands"],
    ["How it works", "/how-it-works", "How NFC Google review stands work"],
    ["For businesses", "/businesses", "NFC review stands for every kind of counter"],
    ["FAQ", "/faq", "Questions about NFC review stands"],
    ["Contact", "/contact", /^Contact /],
  ] as const) {
    test(`header link “${label}” opens ${path}`, async ({ page }) => {
      await open(page, "/");
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.locator("h1")).toHaveText(h1);
    });
  }

  test("every link resolves: anchors exist, pages return 200, others are https/mailto", async ({ page, request }) => {
    await open(page, "/");
    const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")!))]);
    for (const h of hrefs) {
      if (h.startsWith("#") || h.startsWith("/#")) {
        const id = h.slice(h.indexOf("#") + 1);
        expect(await page.locator(`[id="${id}"]`).count(), h).toBe(1);
      } else if (h.startsWith("/")) {
        expect((await request.get(h)).status(), h).toBe(200);
      } else {
        expect(h, h).toMatch(/^(https:|mailto:)/);
      }
    }
  });

  test("direct load of /#products and /#quote", async ({ page }) => {
    await open(page, "/#products");
    await expect(page.getByRole("heading", { name: "Two stands. Same one-tap review." })).toBeInViewport();
    await open(page, "/#quote");
    await expect(page.getByRole("heading", { name: "Get a quote." })).toBeInViewport();
  });

  test("keyboard: skip link is first and moves focus to main content", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit skips links on Tab unless 'Press Tab to highlight each item' is enabled");
    await open(page, "/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });
});

test.describe("products", () => {
  test("showcase switches variant and its quote link preselects that stand", async ({ page }) => {
    await open(page, "/#products");
    const section = page.locator("#products");
    await pick(section, "NFC + QR");
    await expect(section.getByRole("heading", { level: 3 })).toHaveText("NFC + QR");
    await expect(section.getByText(/sample artwork/)).toBeVisible();
    await section.getByRole("link", { name: "Request pricing" }).click();
    await expect(quoteDialog(page).getByRole("radio", { name: "NFC + QR", exact: true })).toBeChecked();
  });

  for (const p of products) {
    test(`product page /products/${p.id}: content, canonical, preselected quote`, async ({ page }) => {
      const res = await page.goto(`/products/${p.id}`);
      expect(res!.status()).toBe(200);
      await expect(page.locator("h1")).toHaveText(`${p.name} stand`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${TEST_SITE}/products/${p.id}`);
      await expect(page.getByRole("heading", { name: "Phone compatibility" })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.getByRole("link", { name: `Get a quote for ${p.name}` }).click();
      await expect(quoteDialog(page).getByRole("radio", { name: p.name, exact: true })).toBeChecked();
    });
  }

  test("unknown product id returns 404", async ({ page }) => {
    expect((await page.goto("/products/gold-edition"))!.status()).toBe(404);
  });

  test("comparison lists both stands; Request pricing preselects each", async ({ page }) => {
    await open(page, "/#compare");
    const table = page.locator("table");
    for (const p of products) {
      await expect(table.getByRole("columnheader", { name: p.name })).toBeVisible();
      await table.getByRole("link", { name: `Request pricing for ${p.name}` }).click();
      await expect(quoteDialog(page).getByRole("radio", { name: p.name, exact: true })).toBeChecked();
      await page.keyboard.press("Escape");
    }
  });
});

test.describe("quote dialog", () => {
  test("header CTA opens it; Escape closes and returns focus", async ({ page }) => {
    await open(page, "/");
    const cta = page.getByRole("link", { name: "Get a quote" }).first();
    await cta.click();
    const dialog = quoteDialog(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0); // nothing preselected
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(cta).toBeFocused();
  });

  test("keyboard only: open, move through fields, close button", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit skips links on Tab by default");
    await open(page, "/");
    await page.getByRole("link", { name: "Get a quote" }).first().focus();
    await page.keyboard.press("Enter");
    const dialog = quoteDialog(page);
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true); // focus stays inside the modal
    }
    await dialog.getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
  });

  test("bulk CTA opens with custom quantity; invalid quantity blocks the contact links", async ({ page, context }) => {
    await open(page, "/#bulk");
    await page.getByRole("link", { name: "Discuss bulk orders" }).click();
    const dialog = quoteDialog(page);
    await expect(dialog.getByRole("radio", { name: "Custom" })).toBeChecked();
    await pick(dialog, "Both");
    await dialog.getByLabel("Custom quantity").fill("0");
    let popups = 0;
    context.on("page", () => popups++);
    await dialog.getByRole("link", { name: "Send via WhatsApp" }).click();
    await expect(dialog.getByText(/Enter a whole number from 1/)).toBeVisible();
    await expect(dialog.getByLabel("Custom quantity")).toBeFocused();
    expect(popups).toBe(0);
    await dialog.getByLabel("Custom quantity").fill("250");
    await expect(dialog.locator("pre")).toContainText("Quantity: 250");
  });

  test("live preview and WhatsApp / Gmail / mailto links carry the exact enquiry", async ({ page }) => {
    await open(page, "/");
    await page.getByRole("link", { name: "Get a quote" }).first().click();
    const dialog = quoteDialog(page);
    await fillQuote(dialog, "NFC + QR", "25");
    await dialog.getByLabel("Business category").selectOption("Café");
    await dialog.getByLabel("Additional requirements").fill("Two outlets\nNeed by 15 Dec");
    const preview = await dialog.locator("pre").innerText();
    for (const line of ["Product: NFC + QR", "Quantity: 25", "Business Name: Corner Café & Bar", "Business Category: Café", "Delivery City: Chennai", "Please share the pricing and delivery details."])
      expect(preview).toContain(line);

    const wa = new URL((await dialog.getByRole("link", { name: "Send via WhatsApp" }).getAttribute("href"))!);
    expect(wa.origin + wa.pathname).toBe(`https://wa.me/${TEST_WHATSAPP}`);
    expect(wa.searchParams.get("text")).toContain("Additional Requirements: Two outlets\nNeed by 15 Dec");
    expect(wa.searchParams.get("text")).toContain("Corner Café & Bar");

    const gm = new URL((await dialog.getByRole("link", { name: "Send via Gmail" }).getAttribute("href"))!);
    expect(gm.hostname).toBe("mail.google.com");
    expect(gm.searchParams.get("to")).toBe(TEST_EMAIL);
    expect(gm.searchParams.get("su")).toBe("Quotation request NFC + QR × 25 — Corner Café & Bar");
    expect(gm.searchParams.get("body")).toContain("Quantity: 25");

    const mailto = (await dialog.getByRole("link", { name: "Open in another email app" }).getAttribute("href"))!;
    expect(mailto.startsWith(`mailto:${TEST_EMAIL}?subject=`)).toBe(true);
    expect(mailto).toContain("%0D%0A");
  });

  test("opening WhatsApp shows a 'not sent yet' note, never a success claim", async ({ page, context }) => {
    await context.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ status: 200, body: "stub" }));
    await open(page, "/#quote");
    const form = page.locator("#quote");
    await fillQuote(form, "NFC Only", "10");
    const [popup] = await Promise.all([context.waitForEvent("page"), form.getByRole("link", { name: "Send via WhatsApp" }).click()]);
    expect(popup.url()).toContain(`wa.me/${TEST_WHATSAPP}`);
    await expect(form.getByText(/only sent when you press Send/)).toBeVisible();
    await expect(form.getByText(/enquiry (sent|received)|thank you/i)).toHaveCount(0);
  });

  test("copy message puts the enquiry on the clipboard", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, "/#quote");
    const form = page.locator("#quote");
    await fillQuote(form, "NFC Only", "5");
    await form.getByRole("button", { name: "Copy message" }).click();
    await expect(form.getByText("Message copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Product: NFC Only");
  });
});

test.describe("contact surfaces", () => {
  test("footer links to the configured WhatsApp number and email", async ({ page }) => {
    await open(page, "/");
    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: `WhatsApp +${TEST_WHATSAPP}` })).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${TEST_WHATSAPP}\\?text=`));
    await expect(footer.getByRole("link", { name: TEST_EMAIL })).toHaveAttribute("href", `mailto:${TEST_EMAIL}`);
  });

  test("floating WhatsApp hides over the hero and story, shows elsewhere", async ({ page }) => {
    await open(page, "/");
    const fab = page.locator(`a[aria-label="Chat with us on WhatsApp"]`);
    await expect(fab).toHaveCSS("opacity", "0");
    await storyTo(page, 0.5);
    await expect(fab).toHaveCSS("opacity", "0");
    await page.locator("#quote").scrollIntoViewIfNeeded();
    await expect(fab).toHaveCSS("opacity", "1");
    await expect(fab).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${TEST_WHATSAPP}`));
  });
});

test.describe("hero 3D stand", () => {
  test("is the first product visual: revealed after its first frame, no illustration first", async ({ page }) => {
    // Sample the illustration's opacity every animation frame from the very start of the load.
    await page.addInitScript(() => {
      const w = window as unknown as { __fallbackMax: number };
      w.__fallbackMax = 0;
      const tick = () => {
        const el = document.querySelector("#top .stage-fallback");
        if (el) w.__fallbackMax = Math.max(w.__fallbackMax, Number(getComputedStyle(el).opacity));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto("/");
    test.skip(!(await hasWebGL(page)), "WebGL unavailable in this browser build");
    const stage = page.locator("#top canvas").locator("xpath=ancestor::div[contains(@class,'transition-opacity')][1]");
    // First load, a normal reload, then a reload that bypasses the HTTP cache.
    // The init script re-runs on each navigation, so every load is sampled from its first frame.
    const cdp = test.info().project.name.includes("chromium") ? await page.context().newCDPSession(page) : null;
    for (const load of ["first", "reload", "hard reload"]) {
      if (load === "hard reload") await cdp?.send("Network.setCacheDisabled", { cacheDisabled: true });
      if (load !== "first") await page.reload();
      await expect(stage, load).toHaveCSS("opacity", "1");
      const t = await page.evaluate(() => ({
        frame: performance.getEntriesByName("tt:hero:first-frame")[0]?.startTime ?? -1,
        max: (window as unknown as { __fallbackMax: number }).__fallbackMax,
      }));
      expect(t.frame, load).toBeGreaterThan(0);
      expect(t.max, `illustration shown before the 3D stand (${load})`).toBe(0);
      // The live stand animates: it keeps drawing frames (it sways while on screen).
      await page.evaluate(installFrameLog);
      const frames = await page.evaluate(async () => {
        const log = (window as unknown as { __frames: { hero: number[] } }).__frames.hero;
        const n = log.length;
        await new Promise((r) => setTimeout(r, 600));
        return log.length - n;
      });
      expect(frames, `hero stand animates (${load})`).toBeGreaterThan(10);
    }
    // The headline and both CTAs are server-rendered and usable without waiting for the scene.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("#top").getByRole("link", { name: "Get a quote" })).toBeEnabled();
    await expect(page.locator("#top").getByRole("link", { name: "See how it works" })).toBeEnabled();
  });

  test("the illustration is hidden by the server markup itself, not a separate stylesheet rule", async ({ request }) => {
    // A dev server serving a stylesheet older than its JS (and browsers without the `scripting`
    // media query) showed the flat stand on every reload while the hero hid it only through CSS.
    const html = await (await request.get("/")).text();
    const fallback = html.match(/<div class="([^"]*\bstage-fallback\b[^"]*)"/);
    expect(fallback?.[1].split(" ")).toContain("opacity-0");
  });

  test("falls back to the illustration if the 3D scene cannot start, and the page stays up", async ({ page }) => {
    // The capability probe gets a context; the scene's own canvas does not.
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      let calls = 0;
      // @ts-expect-error test override
      HTMLCanvasElement.prototype.getContext = function (type: string, ...a: unknown[]) {
        if (/webgl/i.test(type) && calls++ >= 1) return null;
        return orig.call(this, type, ...(a as []));
      };
    });
    await open(page, "/");
    await expect(page.locator("#top .stage-fallback")).toHaveCSS("opacity", "1");
    await expect(page.locator("#top canvas")).toHaveCount(0);
    await expect(page.getByRole("img", { name: "NFC stand illustration" }).first()).toBeVisible();
    // The story's canvas fails the same way: captions keep working, nothing else breaks.
    if (await page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      await storyTo(page, 0.25);
      await expectCaption(page, 1);
    }
    await page.locator("#products").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("shows the illustration", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("#top [data-noscript-stage] svg")).toBeVisible();
      await expect(page.locator("#top").getByRole("link", { name: "Get a quote" })).toBeVisible();
    });
  });
});

test.describe("fallbacks", () => {
  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("shows the static story, no scroll-pinned section", async ({ page }) => {
      await open(page, "/");
      await expect(page.getByRole("heading", { name: "From a tap to a review page in seconds." })).toBeVisible();
      await expect(page.locator("#how-it-works canvas")).toHaveCount(0);
    });
    test("still shows the (still) 3D hero stand where WebGL works", async ({ page }) => {
      await open(page, "/");
      test.skip(!(await hasWebGL(page)), "WebGL unavailable in this browser build");
      await expect(page.locator("#top canvas")).toHaveCount(1);
      await expect(page.locator("#top .stage-fallback")).toHaveCSS("opacity", "0");
    });
  });

  test("without WebGL every section, and the quote flow, still work", async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      // @ts-expect-error test override
      HTMLCanvasElement.prototype.getContext = function (type: string, ...a: unknown[]) {
        return /webgl/i.test(type) ? null : orig.call(this, type, ...(a as []));
      };
    });
    const errors = watchErrors(page);
    await open(page, "/");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.getByRole("img", { name: /stand illustration/ }).first()).toBeAttached();
    await expect(page.locator("#top .stage-fallback")).toHaveCSS("opacity", "1");
    await page.getByRole("link", { name: "Get a quote" }).first().click();
    await fillQuote(quoteDialog(page), "NFC Only", "1");
    await expect(quoteDialog(page).getByRole("link", { name: "Send via WhatsApp" })).toHaveAttribute("href", /wa\.me/);
    expect(errors).toEqual([]);
  });
});
