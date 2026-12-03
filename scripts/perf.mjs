// Lab performance probe. Usage: node scripts/perf.mjs <label> [baseUrl]
// Instruments WebGL in the page (draw calls, texture uploads, contexts) and records
// load metrics, frame timing during a scripted scroll through the story, and JS heap.
// Numbers are lab measurements on this machine Ã¢â‚¬â€ not real-user Core Web Vitals.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const label = process.argv[2] ?? "run";
const base = process.argv[3] ?? "http://localhost:3100";

const instrument = () => {
  const w = window;
  w.__perf = { draws: 0, texBytes: 0, contexts: 0, cls: 0, lcp: 0, longTasks: [], events: [] };
  const P = w.__perf;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = getContext.call(this, type, ...rest);
    if (ctx && /webgl/.test(type) && !this.__counted) {
      this.__counted = true;
      P.contexts++;
    }
    return ctx;
  };
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    for (const fn of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "drawRangeElements"]) {
      const orig = proto[fn];
      if (!orig) continue;
      proto[fn] = function (...a) {
        P.draws++;
        // One rendered frame per synchronous render of the story canvas (first draw in a task).
        const c = this.canvas;
        if (c && !c.__inFrame && c.closest?.("#how-it-works")) {
          c.__inFrame = true;
          P.storyFrames = (P.storyFrames ?? 0) + 1;
          queueMicrotask(() => (c.__inFrame = false));
        }
        return orig.apply(this, a);
      };
    }
    // three.js on WebGL2 allocates with texStorage2D, then uploads with texSubImage2D.
    const storage = proto.texStorage2D;
    if (storage)
      proto.texStorage2D = function (target, levels, fmt, wdt, hgt) {
        P.texBytes += wdt * hgt * 4 * (target === this.TEXTURE_CUBE_MAP ? 6 : 1);
        return storage.apply(this, arguments);
      };
    const tex = proto.texImage2D;
    proto.texImage2D = function (...a) {
      if (a[1] === 0) {
        const src = a.length === 6 ? a[5] : null;
        const wdt = src ? src.width || src.videoWidth || 0 : a[3];
        const hgt = src ? src.height || src.videoHeight || 0 : a[4];
        P.texBytes += wdt * hgt * 4;
      }
      return tex.apply(this, a);
    };
  }
  new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (P.cls += e.value))).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (P.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => P.longTasks.push(e.duration))).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => P.events.push(e.duration))).observe({ type: "event", buffered: true, durationThreshold: 16 });
};

const browser = await chromium.launch({
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11", "--js-flags=--expose-gc"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(instrument);

let bytes = 0;
const byType = {};
page.on("requestfinished", async (req) => {
  const s = await req.sizes().catch(() => null);
  const n = s ? s.responseBodySize + s.responseHeadersSize : 0;
  bytes += n;
  const t = req.resourceType();
  byType[t] = (byType[t] ?? 0) + n;
});

const t0 = Date.now();
await page.goto(base, { waitUntil: "load" });
await page.waitForTimeout(4000); // let lazy 3D chunks, fonts and first frames settle
const load = await page.evaluate(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const gl = document.createElement("canvas").getContext("webgl2");
  const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
  return {
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "unknown",
    domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
    loadEvent: Math.round(nav.loadEventEnd),
    lcp: Math.round(window.__perf.lcp),
    cls: +window.__perf.cls.toFixed(4),
    tbt: Math.round(window.__perf.longTasks.reduce((a, d) => a + Math.max(0, d - 50), 0)),
    longTasks: window.__perf.longTasks.length,
    heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
  };
});

// Scripted scroll through the story: one step per animation frame, ~6 s down.
const scroll = await page.evaluate(async () => {
  const s = document.querySelector("#how-it-works");
  const start = s.offsetTop;
  const range = s.offsetHeight - innerHeight;
  const P = window.__perf;
  const frames = [];
  const draws = [];
  let last = performance.now();
  let lastDraws = P.draws;
  const story0 = P.storyFrames ?? 0;
  const N = 360;
  for (let i = 0; i <= N; i++) {
    scrollTo({ top: start + (i / N) * range, behavior: "instant" }); // the page sets scroll-behavior: smooth
    const t = await new Promise(requestAnimationFrame);
    frames.push(t - last);
    draws.push(P.draws - lastDraws);
    last = t;
    lastDraws = P.draws;
  }
  frames.shift();
  draws.shift();
  const sorted = [...frames].sort((a, b) => a - b);
  const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
  return {
    frames: frames.length,
    // Browser callbacks vs frames the story canvas actually rendered (see also scripts/perf-frames.mjs).
    storyCanvasFrames: (P.storyFrames ?? 0) - story0,
    avgFrameMs: +avg.toFixed(2),
    p95FrameMs: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
    maxFrameMs: +sorted[sorted.length - 1].toFixed(2),
    over33ms: frames.filter((f) => f > 33.4).length,
    avgDrawsPerFrame: +(draws.reduce((a, b) => a + b, 0) / draws.length).toFixed(1),
    maxDrawsPerFrame: Math.max(...draws),
  };
});

// Idle cost: draw calls per second with the page parked on the hero, then on the story.
const idle = async (y) =>
  page.evaluate(async (y) => {
    scrollTo({ top: y === "story" ? document.querySelector("#how-it-works").offsetTop + 200 : 0, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 1500));
    const d0 = window.__perf.draws;
    await new Promise((r) => setTimeout(r, 2000));
    return Math.round((window.__perf.draws - d0) / 2);
  }, y);
const idleHeroDrawsPerSec = await idle("hero");
const idleStoryDrawsPerSec = await idle("story");

// Memory after 5 full down/up passes over the whole page.
const memory = await page.evaluate(async () => {
  const H = document.documentElement.scrollHeight - innerHeight;
  for (let k = 0; k < 5; k++)
    for (const dir of [1, -1])
      for (let i = 0; i <= 60; i++) {
        scrollTo({ top: dir === 1 ? (i / 60) * H : H - (i / 60) * H, behavior: "instant" });
        await new Promise(requestAnimationFrame);
      }
  await new Promise((r) => setTimeout(r, 1500));
  window.gc?.();
  return {
    heapAfter5PassesMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
    contexts: window.__perf.contexts,
    textureUploadMBLevel0: +(window.__perf.texBytes / 1048576).toFixed(1),
  };
});

// Interaction latency (lab INP proxy): toggle variants and quantity.
await page.evaluate(() => document.querySelector("#products").scrollIntoView());
await page.click('label:has(input[name="showcase-variant"][value="nfc-qr"])');
await page.click('label:has(input[name="showcase-variant"][value="nfc"])');
await page.evaluate(() => document.querySelector("#quote").scrollIntoView());
await page.click('#quote label:has(input[value="nfc-qr"])');
await page.click('#quote label:has(input[value="25"])');
await page.waitForTimeout(500);
const maxEventMs = await page.evaluate(() => Math.round(Math.max(0, ...window.__perf.events)));

const result = {
  label,
  date: new Date().toISOString(),
  browser: `Chromium ${browser.version()} (Playwright, headless)`,
  viewport: "1440x900, no network/CPU throttling, localhost production build",
  load: { ...load, transferKB: Math.round(bytes / 1024), byTypeKB: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])) },
  scroll,
  idleHeroDrawsPerSec,
  idleStoryDrawsPerSec,
  memory,
  maxInteractionMs: maxEventMs,
  wallMs: Date.now() - t0,
};
await mkdir("docs/perf", { recursive: true });
await writeFile(`docs/perf/${label}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
