import { test, expect } from "@playwright/test";
import { fillQuote, open, quoteDialog } from "./helpers";

// Build with NEXT_PUBLIC_WHATSAPP_NUMBER / NEXT_PUBLIC_CONTACT_EMAIL empty (port 3201).

test("quote actions are disabled and say why when contact details are missing", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("link", { name: "Get a quote" }).first().click();
  const dialog = quoteDialog(page);
  await fillQuote(dialog, "NFC Only", "5");
  await expect(dialog.getByRole("button", { name: "Send via WhatsApp" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Send via Gmail" })).toBeDisabled();
  await expect(dialog.getByText(/Contact details haven.t been set up yet/)).toBeVisible();
  await expect(dialog.locator('a[href^="https://wa.me"], a[href*="mail.google.com"], a[href^="mailto:"]')).toHaveCount(0);
});

test("no floating WhatsApp button and no dead contact links", async ({ page }) => {
  await open(page, "/");
  await expect(page.locator('a[aria-label="Chat with us on WhatsApp"]')).toHaveCount(0);
  await expect(page.locator("footer").getByText("Contact details coming soon.")).toBeVisible();
  await expect(page.locator('a[href^="https://wa.me"], a[href^="mailto:"]')).toHaveCount(0);
});

// This build also sets NEXT_PUBLIC_GA4_ID=G-TEST123 to exercise the analytics integration.
// Google's hosts are stubbed: no request leaves localhost.
test.describe("GA4 integration (consent-first, CSP-compatible)", () => {
  test.beforeEach(async ({ context }) => {
    await context.route(/googletagmanager\.com|google-analytics\.com/, (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "/* stub */" }),
    );
  });

  test("CSP allows only Google's analytics hosts, bootstrap is same-origin, consent defaults to denied", async ({ page, request }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"];
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://www.googletagmanager.com;");
    expect(csp).not.toMatch(/script-src[^;]*\*/);
    await page.addInitScript(() => {
      (window as unknown as { __csp: string[] }).__csp = [];
      document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { __csp: string[] }).__csp.push(e.effectiveDirective));
    });
    await open(page, "/");
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe("function");
    const consent = await page.evaluate(() =>
      JSON.stringify(((window as unknown as { dataLayer: unknown[] }).dataLayer).map((e) => Array.from(e as ArrayLike<unknown>))),
    );
    expect(consent).toContain('"consent","default"');
    expect(consent).toContain('"analytics_storage":"denied"');
    expect(consent).toContain('"ad_storage":"denied"');
    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
  });

  test("site events reach GA4 with whitelisted, non-personal parameters only", async ({ page }) => {
    await open(page, "/");
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe("function");
    await page.getByRole("link", { name: "Get a quote" }).first().click();
    await fillQuote(quoteDialog(page), "NFC + QR", "25", "Zq7PrivateName");
    const events = await page.evaluate(() =>
      ((window as unknown as { dataLayer: unknown[] }).dataLayer)
        .map((e) => Array.from(e as ArrayLike<unknown>))
        .filter((a) => a[0] === "event")
        .map((a) => ({ name: a[1], params: a[2] as Record<string, string> })),
    );
    expect(events.map((e) => e.name)).toEqual(expect.arrayContaining(["open_quote", "select_product", "select_quantity"]));
    for (const e of events) {
      expect(Object.keys(e.params).every((k) => ["product", "source", "quantity_bucket", "channel"].includes(k))).toBe(true);
      expect(JSON.stringify(e.params)).not.toContain("Zq7PrivateName");
    }
  });
});
