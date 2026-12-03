---
name: tt-webgl-performance
description: Diagnose and fix WebGL performance in this site's React Three Fiber scenes - hero first-frame delay, shader warm-up, R3F render scheduling and invalidation, DPR and contact shadows, canvas texture uploads, and WebGL fallbacks. Use when the hero stand appears late or flashes, the #how-it-works story stutters or drops below 30 fps, or a canvas misbehaves on context loss or missing WebGL.
---

# TT WebGL performance

Scenes live in `src/components/three/`. Measure before changing anything; quote numbers from `docs/perf/`.

## Measure

1. Production build only: `npm run build`, then `npm run start -- -p 3100`.
2. `node scripts/perf-frames.mjs <label> http://localhost:3100 --profiles=desktop,mobile,mobile-4x` (add `--trace` for a Chrome trace in `docs/perf/`). It reports separately:
   - canvas mount, hero first draw, `tt:hero:first-frame` mark, and when the hero canvas becomes visible (effective opacity);
   - story-canvas rendered frames vs `requestAnimationFrame` callbacks, per full second, p95 and max gap;
   - long tasks as `duration@offset` inside each timed scroll.
3. App marks (`performance.getEntries()` names starting `tt:`): `tt:<scene>:chunk`, `:created`, `:warmup`, `:first-frame`. Chunk load, renderer setup and shader warm-up are separate.
4. `node scripts/perf.mjs <label>` covers load metrics, draw calls, texture bytes, heap and interaction latency.

Probe pitfalls already hit here: `html { scroll-behavior: smooth }` makes `scrollTo(0, y)` animate, so use `{ behavior: "instant" }`. Hydration replaces the static story section, so re-query `#how-it-works` every frame.

## Known causes and their fixes (keep them)

- **Story at 30 fps on a 60 Hz display.** `invalidate()` called from GSAP's tick lets R3F schedule its own rAF, which interleaves and draws every other frame. `StoryCanvas` hands the scroll driver `state.advance()`, so the render happens in GSAP's tick. Do not go back to `invalidate()` for scroll updates.
- **Canvas never created during continuous scroll.** R3F's default `resize` routes react-use-measure's ResizeObserver through a 50 ms scroll debounce. Every `<Canvas>` takes `resize={CANVAS_RESIZE}` from `capability.ts`.
- **Mid-scroll shader compile.** `compileAsync` (in `Warmup`) only walks visible objects, so anything mounted with `visible={false}` compiles on first show. Check long-task offsets in the probe before blaming this.
- **Below-the-fold contexts stealing story frames.** Create them with `useNearViewport(ref, enabled, margin, true)`, which waits for a scroll pause.
- **Hero reveal.** `FirstFrame` fires after three's frame counter moves (`addAfterEffect`). Never use rAF-count guesses. The illustration is hidden by an `opacity-0` class in the server markup and shown only for no WebGL or failure. No-JS visitors get a `<noscript>` copy. Don't move the hiding into a separate stylesheet rule or a `scripting` media query: a dev server serving stale CSS, or a browser without that query, then shows the flat stand on every reload.
- **Context creation failure.** Pass `gl={createRenderer(...)}` and wrap the scene in `SceneBoundary`. A sync throw from three escapes boundaries and takes down the page. An async renderer adds about 300 ms (Suspense throttle), so `createRenderer` stays synchronous on success.

## Before tuning quality

Check in this order: scheduling (frames vs rAF), long tasks during the window, GPU time in a trace. DPR caps live per scene (`dpr` props). `Studio.tsx` is shared by every scene, so make quality changes per scene through props (`lite`, `shadow`). Contact shadows re-render the scene each frame; drop them only with measurements that show GPU-bound frames. Phone screen texture redraws are quantized in `StoryCanvas` (`Math.round(pse.screenT * 24)`); `timeline.ts` stays continuous.

## Verify

Use the `tt-browser-regression` skill for the before/after runs and the test suite.
