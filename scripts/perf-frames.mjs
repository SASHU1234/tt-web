// Startup and frame-pacing probe for the hero stand and the #how-it-works story.
// Usage: node scripts/perf-frames.mjs <label> [baseUrl] [--profiles=desktop,mobile,mobile-4x] [--trace]
//
// What it measures, separately:
// - Canvas mount: when each <canvas> is attached under #top (hero) or #how-it-works (story).
// - Rendered frames: one per synchronous WebGL render of a canvas (first draw call in a task;
//   the burst of draws in that render is one frame). These are frames the GPU was asked to draw,
//   which the compositor presents on the next vsync.
// - Browser callbacks: requestAnimationFrame callbacks over the same window.
// - Hero visibility: the canvas's effective opacity (product of opacities up to <body>), sampled
//   every animation frame, plus the static illustration's opacity to catch a flash.
// Scroll samples are time-driven: position is a function of elapsed time, so a slow run covers
// the same distance in the same time as a fast run, and frame drops show up as gaps, not as
// a longer run. Lab numbers on this machine, not field data.
import { chromium, devices } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
const [label = "frames", base = "http://localhost:3100"] = args.filter((a) => !a.startsWith("--"));
const profiles = (flags.profiles ?? "desktop,mobile,mobile-4x").split(",");

const PROFILES = {
  desktop: { context: { viewport: { width: 1440, height: 900 } }, cpu: 1, note: "1440x900, DPR 1, no throttling" },
  mobile: { context: devices["Pixel 7"], cpu: 1, note: "Emulated Pixel 7 (412x839, DPR 2.625, touch), no CPU throttling" },
  "mobile-4x": { context: devices["Pixel 7"], cpu: 4, note: "Emulated Pixel 7 with 4x CPU throttling (CDP)" },
};

const instrument = () => {
  const P = (window.__f = { frames: { hero: [], story: [], other: [] }, mounts: {}, raf: [], rafOn: false, longTasks: [], hero: {} });
  const keyOf = (c) => (c.__k ??= c.closest("#top") ? "hero" : c.closest("#how-it-works") ? "story" : "other");
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    for (const fn of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "drawRangeElements"]) {
      const orig = proto[fn];
      if (!orig) continue;
      proto[fn] = function (...a) {
        const c = this.canvas;
        if (c && !c.__inFrame) {
          c.__inFrame = true;
          P.frames[keyOf(c)].push(performance.now());
          queueMicrotask(() => (c.__inFrame = false)); // a render is synchronous: one frame per task
        }
        return orig.apply(this, a);
      };
    }
  }
  new MutationObserver(() => {
    for (const c of document.querySelectorAll("canvas")) {
      const k = c.closest("#top") ? "hero" : c.closest("#how-it-works") ? "story" : null;
      if (k && P.mounts[k] === undefined) P.mounts[k] = performance.now();
    }
  }).observe(document, { childList: true, subtree: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => P.longTasks.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (P.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (P.cls = (P.cls ?? 0) + (e.hadRecentInput ? 0 : e.value)))).observe({ type: "layout-shift", buffered: true });

  const opacity = (el) => {
    let o = 1;
    for (; el && el !== document.body; el = el.parentElement) o *= +getComputedStyle(el).opacity;
    return o;
  };
  // Hero sampling: first 10 s only.
  const tick = (t) => {
    if (P.rafOn) P.raf.push(t);
    if (t < 10000) {
      const H = P.hero;
      const c = document.querySelector("#top canvas");
      const svg = document.querySelector("#top svg[role=img], #top [data-stand-illustration]");
      const oc = c ? opacity(c) : 0;
      const os = svg ? opacity(svg) : 0;
      if (oc > 0.01 && H.canvasVisibleStart === undefined) H.canvasVisibleStart = t;
      if (oc > 0.99 && H.canvasVisibleFull === undefined) H.canvasVisibleFull = t;
      // An illustration that becomes visible and then is replaced = a flash before the model.
      H.svgMaxOpacity = Math.max(H.svgMaxOpacity ?? 0, os);
      if (os > 0.05) H.svgLastVisible = t;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const r1 = (n) => (n === undefined || n === null ? null : Math.round(n));

function stats(frames, t0, t1) {
  const ts = frames.filter((t) => t >= t0 && t <= t1);
  const gaps = ts.slice(1).map((t, i) => t - ts[i]);
  // Leading/trailing gap to the window edges also counts as time with no new frame.
  if (ts.length) gaps.push(ts[0] - t0, t1 - ts[ts.length - 1]);
  const sorted = [...gaps].sort((a, b) => a - b);
  const seconds = [];
  for (let s = t0; s + 1000 <= t1; s += 1000) seconds.push(ts.filter((t) => t >= s && t < s + 1000).length);
  return {
    windowMs: r1(t1 - t0),
    frames: ts.length,
    fps: +((ts.length * 1000) / (t1 - t0)).toFixed(1),
    minFpsPerFullSecond: seconds.length ? Math.min(...seconds) : null,
    perSecond: seconds,
    p95GapMs: sorted.length ? +sorted[Math.floor(sorted.length * 0.95)].toFixed(1) : null,
    maxGapMs: sorted.length ? +sorted[sorted.length - 1].toFixed(1) : null,
    gapsOver33: gaps.filter((g) => g > 33.4).length,
    gapsOver50: gaps.filter((g) => g > 50).length,
    longestGapsMs: [...gaps].sort((a, b) => b - a).slice(0, 3).map((g) => +g.toFixed(1)),
  };
}

/** Time-driven scroll inside the story. path(u) â†’ progress for u âˆˆ [0,1] over durationMs. */
async function timedScroll(page, durationMs, path) {
  return page.evaluate(
    async ({ durationMs, path }) => {
      const f = new Function("u", `return (${path})(u)`);
      // Re-query every frame: on a cold load hydration replaces the server-rendered (static) story
      // section with the scroll-driven one, and a held reference would be detached (offsetTop 0).
      const at = (p) => {
        const s = document.querySelector("#how-it-works");
        return s.offsetTop + p * (s.offsetHeight - innerHeight);
      };
      const F = window.__f;
      F.raf = [];
      F.rafOn = true;
      const t0 = performance.now();
      await new Promise((done) => {
        const step = (t) => {
          const u = Math.min(1, (t - t0) / durationMs);
          // "instant": the page sets scroll-behavior: smooth, which would turn per-frame scrollTo calls
          // into restarted smooth scrolls that barely move.
          scrollTo({ top: at(f(u)), behavior: "instant" });
          if (u < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
      const t1 = performance.now();
      F.rafOn = false;
      return { t0, t1, raf: F.raf.slice() };
    },
    { durationMs, path: path.toString() },
  );
}

async function wheelBurst(page, viewport) {
  // Real input events: alternating bursts, as in the e2e rapid-reversal test.
  const t0 = await page.evaluate(() => {
    window.__f.raf = [];
    window.__f.rafOn = true;
    return performance.now();
  });
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  for (let k = 0; k < 6; k++) for (let i = 0; i < 8; i++) await page.mouse.wheel(0, k % 2 ? -300 : 420);
  return page.evaluate((t0) => {
    window.__f.rafOn = false;
    return { t0, t1: performance.now(), raf: window.__f.raf.slice() };
  }, t0);
}

async function frameStats(page, w) {
  const frames = await page.evaluate(() => window.__f.frames.story.slice());
  const lt = await page.evaluate(() => window.__f.longTasks.slice());
  const raf = stats(w.raf, w.t0, w.t1);
  return {
    storyCanvas: stats(frames, w.t0, w.t1),
    browserCallbacks: { frames: raf.frames, fps: raf.fps, p95GapMs: raf.p95GapMs, maxGapMs: raf.maxGapMs },
    // "duration@offset from window start", to place a long task on the timed scroll path.
    longTasks: lt.filter(([s]) => s >= w.t0 && s <= w.t1).map(([s, d]) => `${r1(d)}@${r1(s - w.t0)}`),
  };
}

async function newPage(browser, profile) {
  const P = PROFILES[profile];
  const context = await browser.newContext(P.context);
  const page = await context.newPage();
  await page.addInitScript(instrument);
  if (P.cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: P.cpu });
  }
  return { context, page };
}

/** App timing marks and measures (tt:*) left by the scene components. */
const marks = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      performance
        .getEntries()
        .filter((e) => e.name.startsWith("tt:"))
        .map((e) => [e.name, e.entryType === "measure" ? `${Math.round(e.startTime)}+${Math.round(e.duration)}` : Math.round(e.startTime)]),
    ),
  );

async function startup(page) {
  await page.waitForTimeout(7000);
  const m = await marks(page);
  return { marks: m, ...(await page.evaluate(() => {
    const F = window.__f;
    const paint = Object.fromEntries(performance.getEntriesByType("paint").map((e) => [e.name, Math.round(e.startTime)]));
    const nav = performance.getEntriesByType("navigation")[0];
    const lt = F.longTasks.filter(([s]) => s < 7000);
    const H = F.hero;
    return {
      firstPaint: paint["first-paint"],
      fcp: paint["first-contentful-paint"],
      lcp: Math.round(F.lcp ?? 0),
      cls: +(F.cls ?? 0).toFixed(4),
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
      load: Math.round(nav.loadEventEnd),
      heroCanvasMount: Math.round(F.mounts.hero ?? -1),
      heroFirstDraw: Math.round(F.frames.hero[0] ?? -1),
      heroVisibleStart: Math.round(H.canvasVisibleStart ?? -1),
      heroVisibleFull: Math.round(H.canvasVisibleFull ?? -1),
      illustrationMaxOpacity: +(H.svgMaxOpacity ?? 0).toFixed(2),
      illustrationLastVisible: Math.round(H.svgLastVisible ?? -1),
      tbt: Math.round(lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0)),
      longTasks: lt.map(([s, d]) => `${Math.round(s)}+${Math.round(d)}`),
    };
  })) };
}

const browser = await chromium.launch({
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
});
const out = { label, date: new Date().toISOString(), browser: `Chromium ${browser.version()} (Playwright headless shell)`, base, profiles: {} };

for (const profile of profiles) {
  const R = (out.profiles[profile] = { environment: PROFILES[profile].note });
  const viewport = PROFILES[profile].context.viewport;

  // 1. Cold load in a fresh context (empty HTTP and shader caches for this profile).
  {
    const { context, page } = await newPage(browser, profile);
    await page.goto(base, { waitUntil: "commit" });
    R.cold = await startup(page);
    R.gpu = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const d = gl?.getExtension("WEBGL_debug_renderer_info");
      return { renderer: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : "unknown", dpr: devicePixelRatio };
    });
    // 2. Reload.
    await page.reload({ waitUntil: "commit" });
    R.reload = await startup(page);
    await context.close();
  }

  // 3. Scroll immediately on a fresh load: entry into the story overlaps chunk load and warm-up.
  {
    const { context, page } = await newPage(browser, profile);
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => scrollTo({ top: document.querySelector("#how-it-works").offsetTop - innerHeight, behavior: "instant" }));
    const w = await timedScroll(page, 3000, (u) => -0.05 + u * 0.4);
    await page.waitForTimeout(2000);
    // Pacing once the story is actually on screen (its first full frame), separately from the wait for it.
    const first = await page.evaluate(() => performance.getEntriesByName("tt:story:first-frame")[0]?.startTime);
    const frames = await page.evaluate(() => window.__f.frames.story.slice());
    R.coldEntryAfterFirstFrame = first && first < w.t1 - 1000 ? stats(frames, first, w.t1) : null;
    R.coldEntry = {
      scrollStartMs: Math.round(w.t0),
      mountMs: await page.evaluate(() => Math.round(window.__f.mounts.story ?? -1)),
      firstDrawMs: await page.evaluate(() => Math.round(window.__f.frames.story[0] ?? -1)),
      marks: await marks(page),
      ...(await frameStats(page, w)),
    };
    await context.close();
  }

  // 4. Warmed story.
  {
    const { context, page } = await newPage(browser, profile);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => scrollTo({ top: document.querySelector("#how-it-works").offsetTop, behavior: "instant" }));
    await page.waitForTimeout(3000); // canvas created and warmed
    const run = async (ms, path) => {
      const w = await timedScroll(page, ms, path);
      const r = await frameStats(page, w);
      await page.waitForTimeout(1200); // let the scrub settle; idle frames must stop
      const idle = await page.evaluate(async () => {
        const n = window.__f.frames.story.length;
        await new Promise((r) => setTimeout(r, 1000));
        return window.__f.frames.story.length - n;
      });
      return { ...r, idleFramesPerSecondAfter: idle };
    };
    if (flags.trace !== undefined) await browser.startTracing(page, { path: `docs/perf/trace-${label}-${profile}.json`, screenshots: false });
    R.slowDown = await run(8000, (u) => u);
    R.fastUp = await run(2000, (u) => 1 - u);
    R.fastDown = await run(2000, (u) => u);
    R.reversals = await run(4000, (u) => 0.45 + 0.12 * Math.sin(u * Math.PI * 10)); // 5 down/up cycles across the tap
    R.stopGo = await run(4000, (u) => 0.2 + 0.5 * (Math.floor(u * 4) / 4 + Math.min(1, (u * 4) % 1 * 2) / 4)); // move, stop, move
    if (flags.trace !== undefined) await browser.stopTracing();
    await page.evaluate(() => scrollTo({ top: document.querySelector("#how-it-works").offsetTop + 300, behavior: "instant" }));
    await page.waitForTimeout(800);
    R.wheel = await frameStats(page, await wheelBurst(page, viewport));
    await context.close();
  }
  console.error(`${profile} done`);
}

await browser.close();
await mkdir("docs/perf", { recursive: true });
await writeFile(`docs/perf/${label}.json`, JSON.stringify(out, null, 2));

// Compact summary.
for (const [name, R] of Object.entries(out.profiles)) {
  console.log(`\n== ${name}: ${R.environment} | ${R.gpu?.renderer} DPR ${R.gpu?.dpr}`);
  for (const k of ["cold", "reload"]) {
    const s = R[k];
    console.log(
      `${k}: FP ${s.firstPaint} FCP ${s.fcp} LCP ${s.lcp} CLS ${s.cls} TBT ${s.tbt} | hero mount ${s.heroCanvasMount} draw ${s.heroFirstDraw} frame ${s.marks["tt:hero:first-frame"] ?? "-"} visible ${s.heroVisibleStart}->${s.heroVisibleFull} | svg max ${s.illustrationMaxOpacity} last ${s.illustrationLastVisible}`,
    );
  }
  const a = R.coldEntryAfterFirstFrame;
  if (a) console.log(`coldEntry after story first frame: fps ${a.fps} min/s ${a.minFpsPerFullSecond} p95 ${a.p95GapMs} max ${a.maxGapMs} longest ${a.longestGapsMs}`);
  for (const k of ["coldEntry", "slowDown", "fastUp", "fastDown", "reversals", "stopGo", "wheel"]) {
    const s = R[k];
    const c = s.storyCanvas;
    console.log(
      (k === "coldEntry" ? `coldEntry scroll ${s.scrollStartMs} mount ${s.mountMs} firstDraw ${s.firstDrawMs} ${JSON.stringify(s.marks)}\n` : "") +
      `${k.padEnd(9)} story fps ${c.fps} min/s ${c.minFpsPerFullSecond} p95 ${c.p95GapMs} max ${c.maxGapMs} >33 ${c.gapsOver33} | raf ${s.browserCallbacks.fps} max ${s.browserCallbacks.maxGapMs} | LT ${s.longTasks.join(",") || "-"}${s.idleFramesPerSecondAfter !== undefined ? ` | idle ${s.idleFramesPerSecondAfter}/s` : ""}${s.mountMs !== undefined ? ` | mount ${s.mountMs}` : ""}`,
    );
  }
}
