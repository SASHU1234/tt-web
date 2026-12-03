import { expect, type Locator, type Page } from "@playwright/test";

/** Collects uncaught page errors and console errors for the test to assert on. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  return errors;
}

export const hasWebGL = (page: Page) =>
  page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  });

/**
 * Scrolls the story to normalised progress p and waits for the 0.6 s scrub to settle.
 *
 * The site sets `scroll-behavior: smooth` on <html>, so scrollTo() animates like a user's jump. On a slow runner that
 * animation can stop part-way (busy main thread, a ScrollTrigger refresh), and every later step then runs at the wrong
 * position. So the scroll is re-issued until the page is there, and the position is checked again after settling.
 */
export async function storyTo(page: Page, p: number, settle = 1500) {
  const started = Date.now();
  let target = NaN;
  let at = NaN;
  await expect
    .poll(
      async () => {
        ({ target, at } = await page.evaluate((p) => {
          const s = document.querySelector<HTMLElement>("#how-it-works")!;
          const y = Math.round(s.offsetTop + p * (s.offsetHeight - window.innerHeight));
          if (Math.abs(scrollY - y) > 2) window.scrollTo(0, y);
          return { target: y, at: scrollY };
        }, p));
        return Math.abs(at - target) <= 2;
      },
      { message: `story scroll did not reach progress ${p}`, timeout: 15_000 },
    )
    .toBe(true);
  // Same total wait as a plain scrollTo + settle, but never less than the scrub needs after arriving.
  await page.waitForTimeout(Math.max(800, settle - (Date.now() - started)));
  const y = await page.evaluate(() => scrollY);
  expect(Math.abs(y - target), `story scroll moved from ${target} to ${y} while settling`).toBeLessThanOrEqual(2);
}

/** Story section height in units of 100svh (the small viewport height browsers use for svh). Runs in the page. */
export function svhRatio() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;height:100svh;width:0";
  document.body.appendChild(probe);
  const svh = probe.offsetHeight;
  probe.remove();
  return document.querySelector<HTMLElement>("#how-it-works")!.offsetHeight / svh;
}

/** Index of the fully visible caption, or -1. */
export const visibleCaption = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("#how-it-works ol li")].findIndex((li) => Number(li.style.opacity) > 0.95),
  );

export async function expectCaption(page: Page, index: number) {
  await expect.poll(() => visibleCaption(page), { timeout: 6000 }).toBe(index);
}



/** Navigate and wait until the page is hydrated and its lazy chunks have loaded. */
export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
}

/** Clicks the visible chip/label of a visually hidden radio. */
export const pick = (scope: Locator, name: string) =>
  scope.locator("label").filter({ has: scope.page().getByRole("radio", { name, exact: true }) }).click();

/** The open quote dialog. */
export const quoteDialog = (page: Page) => page.getByRole("dialog", { name: "Request a quote" });

/** Picks stand and quantity inside a quote form (dialog or inline section). */
export async function fillQuote(scope: Locator, product: string, quantity: string, business = "Corner Café & Bar") {
  await pick(scope, product);
  await pick(scope, quantity);
  await scope.getByLabel("Business name").fill(business);
  await scope.getByLabel("Delivery city").fill("Chennai");
}
