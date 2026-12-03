import { test, expect } from "@playwright/test";
import { TEST_WHATSAPP } from "./constants";
import { expectCaption, fillQuote, hasWebGL, open, quoteDialog, storyTo, svhRatio } from "./helpers";

// Emulated phones (Pixel 7 / iPhone 14 viewport, touch, UA) — not physical devices.

test("menu opens, closes with Escape, and its links navigate and close it", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Open menu" }).tap();
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
  await page.getByRole("button", { name: "Open menu" }).tap();
  await page.locator("#mobile-menu").getByRole("link", { name: "FAQ" }).tap();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Questions about NFC review stands");
});

test("no horizontal overflow from top to bottom", async ({ page }) => {
  await open(page, "/");
  for (const y of [0, 0.25, 0.5, 0.75, 1]) {
    await page.evaluate((y) => window.scrollTo(0, y * document.body.scrollHeight), y);
    await page.waitForTimeout(300);
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw).toBeLessThanOrEqual(cw);
  }
});

test("quote dialog is a bottom sheet that works with touch", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("link", { name: "Get a quote" }).first().tap();
  const dialog = quoteDialog(page);
  await expect(dialog).toBeVisible();
  const vp = page.viewportSize()!;
  // Poll: the sheet slides up for 220 ms.
  await expect.poll(async () => { const b = (await dialog.boundingBox())!; return Math.round(b.y + b.height); }).toBeCloseTo(vp.height, -1);
  expect((await dialog.boundingBox())!.width).toBeCloseTo(vp.width, -1); // full width
  await fillQuote(dialog, "NFC + QR", "10");
  const wa = dialog.getByRole("link", { name: "Send via WhatsApp" });
  await wa.scrollIntoViewIfNeeded();
  await expect(wa).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${TEST_WHATSAPP}\\?text=`));
  await dialog.getByRole("button", { name: "Close" }).tap();
  await expect(dialog).toBeHidden();
});

test("story uses the shorter mobile length and fills the screen", async ({ page }) => {
  await open(page, "/");
  test.skip(!(await hasWebGL(page)), "WebGL unavailable in this emulated browser");
  await expect.poll(() => page.evaluate(svhRatio)).toBeCloseTo(3.4, 1);
  await storyTo(page, 0.75);
  await expectCaption(page, 4);
  const box = await page.locator("#how-it-works canvas").boundingBox();
  expect(box!.width).toBeCloseTo(page.viewportSize()!.width, -1);
});
