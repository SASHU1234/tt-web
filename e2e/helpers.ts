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

/** Scrolls the story to normalised progress p and waits for the 0.6 s scrub to settle. */
export async function storyTo(page: Page, p: number, settle = 1500) {
  await page.evaluate((p) => {
    const s = document.querySelector<HTMLElement>("#how-it-works")!;
    window.scrollTo(0, s.offsetTop + p * (s.offsetHeight - window.innerHeight));
  }, p);
  await page.waitForTimeout(settle);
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



type FrameLog = { hero: number[]; story: number[] };

/**
 * Records a timestamp for each WebGL frame drawn into the hero (#top) or story (#how-it-works)
 * canvas: the first draw call in a task (a render is synchronous). Runs in the page; pass it to
 * page.addInitScript or page.evaluate. Patches the prototypes, so it also sees existing contexts.
 */
export function installFrameLog() {
  const w = window as unknown as { __frames?: FrameLog };
  if (w.__frames) return;
  const log: FrameLog = (w.__frames = { hero: [], story: [] });
  type Ctx = { canvas: HTMLCanvasElement & { __busy?: boolean } };
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype] as unknown as Record<string, (...a: unknown[]) => unknown>[]) {
    for (const fn of ["drawElements", "drawArrays"]) {
      const orig = proto[fn];
      proto[fn] = function (this: Ctx, ...a: unknown[]) {
        const c = this.canvas;
        if (c && !c.__busy) {
          c.__busy = true;
          const key = c.closest("#top") ? "hero" : c.closest("#how-it-works") ? "story" : null;
          if (key) log[key].push(performance.now());
          queueMicrotask(() => (c.__busy = false));
        }
        return orig.apply(this, a);
      };
    }
  }
}

/**
 * Scrolls the story from progress `from` to `to` over `ms`, positioned by elapsed time (instant
 * jumps each animation frame, as a continuous scroll would). Returns the requestAnimationFrame
 * count and the story canvas frames drawn in that window.
 */
export const timedStoryScroll = (page: Page, from: number, to: number, ms: number) =>
  page.evaluate(
    ({ from, to, ms }) =>
      new Promise<{ rafs: number; frames: number; sizedWhileScrolling: boolean }>((done) => {
        const log = (window as unknown as { __frames: FrameLog }).__frames;
        const n0 = log.story.length;
        const t0 = performance.now();
        let rafs = 0;
        let sized = false;
        const step = (t: number) => {
          rafs++;
          const u = Math.min(1, (t - t0) / ms);
          const s = document.querySelector<HTMLElement>("#how-it-works")!; // re-query: hydration swaps it
          window.scrollTo({ top: s.offsetTop + (from + (to - from) * u) * (s.offsetHeight - innerHeight), behavior: "instant" });
          const c = s.querySelector("canvas");
          sized ||= !!c && c.width > 300; // R3F sized the drawing buffer (300×150 is the HTML default)
          if (u < 1) requestAnimationFrame(step);
          else done({ rafs, frames: log.story.length - n0, sizedWhileScrolling: sized });
        };
        requestAnimationFrame(step);
      }),
    { from, to, ms },
  );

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
