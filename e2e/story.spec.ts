import { test, expect } from "@playwright/test";
import { expectCaption, hasWebGL, installFrameLog, storyTo, svhRatio, timedStoryScroll, visibleCaption, watchErrors } from "./helpers";

// Captions are driven by the same progress value as the 3D scene, so they are a reliable
// DOM-level probe of the timeline position. Index → caption: 0 Meet · 1 Bring · 2 Tap · 3 Offers · 4 Direct path.

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  test.skip(!(await hasWebGL(page)), "WebGL unavailable in this browser build — static story covered in site.spec");
  await expect(page.locator("#how-it-works canvas")).toHaveCount(0); // not created during load
  await storyTo(page, 0.02);
  await expect(page.locator("#how-it-works canvas")).toHaveCount(1); // created when the section nears
});

test("forward then reverse scrolling restores every caption", async ({ page }) => {
  const errors = watchErrors(page);
  for (const [p, i] of [
    [0.02, 0], [0.25, 1], [0.42, 2], [0.58, 3], [0.75, 4],
    [0.58, 3], [0.42, 2], [0.25, 1], [0.02, 0],
  ] as const) {
    await storyTo(page, p);
    await expectCaption(page, i);
  }
  expect(errors).toEqual([]);
});

test("rapid wheel bursts and direction changes settle on the right state", async ({ page }) => {
  const errors = watchErrors(page);
  await page.mouse.move(700, 450);
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, k % 2 ? -600 : 900);
  }
  await storyTo(page, 0.75);
  await expectCaption(page, 4);
  await storyTo(page, 0.25);
  await expectCaption(page, 1);
  expect(errors).toEqual([]);
});

test("resize to phone width and back, and landscape orientation", async ({ page }) => {
  const errors = watchErrors(page);
  const height = () => page.evaluate(svhRatio);
  expect(await height()).toBeCloseTo(5.4, 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(height).toBeCloseTo(3.4, 1);
  await storyTo(page, 0.58);
  await expectCaption(page, 3);
  await page.setViewportSize({ width: 844, height: 390 }); // phone in landscape
  await storyTo(page, 0.25);
  await expectCaption(page, 1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await storyTo(page, 0.75);
  await expectCaption(page, 4);
  const canvas = await page.locator("#how-it-works canvas").boundingBox();
  expect(canvas!.width).toBeCloseTo(1440, -1);
  expect(errors).toEqual([]);
});

test("reload inside the section resumes at the same point", async ({ page }) => {
  await storyTo(page, 0.58);
  await page.reload();
  await page.waitForTimeout(2500);
  const idx = await visibleCaption(page);
  // Browsers restore scroll on reload; the timeline must match wherever the page lands.
  const p = await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>("#how-it-works")!;
    return (scrollY - s.offsetTop) / (s.offsetHeight - innerHeight);
  });
  if (p > 0.53 && p < 0.62) expect(idx).toBe(3);
  else expect(p).toBeLessThan(0.02); // browser chose not to restore: must be at the top, not stuck mid-state
});

test("returning from another route rebuilds the story", async ({ page }) => {
  const res = await page.goto("/does-not-exist");
  expect(res!.status()).toBe(404);
  await page.goBack();
  await page.waitForURL((u) => u.pathname === "/");
  await page.waitForLoadState("load");
  await page.waitForTimeout(1000);
  await storyTo(page, 0.25);
  await expectCaption(page, 1);
  await expect(page.locator("#how-it-works canvas")).toHaveCount(1);
});

test("background tab and return keeps the timeline live", async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto("about:blank");
  await other.bringToFront();
  await page.waitForTimeout(1000);
  await page.bringToFront();
  await storyTo(page, 0.75);
  await expectCaption(page, 4);
  await other.close();
});

test("WebGL context loss does not break scrolling or captions", async ({ page }) => {
  const errors = watchErrors(page);
  await storyTo(page, 0.3);
  const lost = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>("#how-it-works canvas")!;
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    const ext = gl?.getExtension("WEBGL_lose_context");
    ext?.loseContext();
    (window as unknown as { __restore?: () => void }).__restore = () => ext?.restoreContext();
    return !!ext;
  });
  expect(lost).toBe(true);
  await storyTo(page, 0.75);
  await expectCaption(page, 4);
  await page.evaluate(() => (window as unknown as { __restore: () => void }).__restore());
  await storyTo(page, 0.25);
  await expectCaption(page, 1);
  expect(errors.filter((e) => !/context lost|CONTEXT_LOST/i.test(e))).toEqual([]);
});

test("the 3D scene draws on every animation frame while scrolling", async ({ page }) => {
  await page.evaluate(installFrameLog);
  await page.waitForFunction(() => performance.getEntriesByName("tt:story:first-frame").length > 0);
  const r = await timedStoryScroll(page, 0.05, 0.45, 2000);
  // Rendering is driven from GSAP's tick: one frame per animation frame, not every other one
  // (the old invalidate() path drew at half the display rate).
  expect(r.frames / r.rafs).toBeGreaterThan(0.8);
});

test("a canvas created mid-scroll starts drawing before the scrolling stops", async ({ page }) => {
  // Fresh load, then scroll continuously from above the story into it, without pausing.
  await page.addInitScript(installFrameLog);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const r = await timedStoryScroll(page, -0.1, 0.4, 4000);
  expect(r.sizedWhileScrolling).toBe(true);
  expect(r.frames).toBeGreaterThan(30);
});

test("the section never traps the user", async ({ page }) => {
  await storyTo(page, 1, 800);
  await page.keyboard.press("PageDown");
  await expect(page.locator("#products")).toBeInViewport();
  await page.keyboard.press("End");
  await expect(page.locator("footer")).toBeInViewport();
});
