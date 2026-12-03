# Performance measurements

Lab measurements on one development machine. They are not real-user Core Web Vitals (no field data exists yet).

**Environment:** Windows 10 Pro 19045. NVIDIA GeForce GTX 1650 via ANGLE/D3D11. Node 24.19. Production build (`next build && next start`) on localhost, no network throttling.

- `perf-*.json`: `node scripts/perf.mjs <label>`. Playwright Chromium 159 headless shell, 1440×900, no CPU throttling. Instruments WebGL draw calls and texture allocations, records LCP/CLS/long tasks, frame times during a scripted 360-frame scroll through the story, JS heap after 5 full-page passes, and event durations (lab INP proxy).
- `lighthouse-*.json`: Lighthouse 13.6.0 with installed Chrome (headless). "mobile" is Lighthouse's default simulated Moto G Power (4× CPU, slow 4G). "desktop" is `--preset=desktop`.

| Metric | Before | After |
| --- | --- | --- |
| Probe: LCP | 1,748 ms | 1,160 ms |
| Probe: total blocking time (load window) | 1,037 ms | 336 ms |
| Probe: CLS | 0 | 0 |
| Probe: story scroll frame time avg / p95 / frames > 33 ms | 16.67 / 16.7 / 0 | 16.67 / 16.7 / 0 |
| Probe: draw calls per story frame | 13 | 13 |
| Probe: hero idle draw calls / s (60 fps sway) | 780 | 787 |
| Probe: story idle draw calls / s | 0 | 0 |
| Probe: texture allocation, level 0 (all canvases) | 33.3 MB | 19.6 MB |
| Probe: JS heap after load → after 5 passes | 12.1 → 12.1 MB | 13.6 → 13.6 MB |
| Probe: slowest interaction (variant, quantity) | 40 ms | 40 ms |
| Transfer (localhost, compressed) | 546 KB | 550 KB |
| Lighthouse mobile: performance / LCP / TBT / CLS | 69 / 0.8 s / 6,000 ms / 0 | 71 / 0.9 s / 2,326 ms / 0 |
| Lighthouse desktop: performance / LCP / TBT / CLS | 69 / 1.0 s / 1,180 ms / 0 | 81 / 1.1 s / 376 ms / 0 |
| Lighthouse accessibility / best practices / SEO | 100 / 100 / 100 | 100 / 100 / 100 |

"Draw calls per story frame" is the average over all scroll frames, about 13 for one render: a stand is 4 draws, the phone about 9, plus contact shadow passes. "Hero idle" counts draws per second while the hero stand sways continuously.

What moved the numbers:
- **WebGL canvases created only when needed.** Story and showcase canvases are created one viewport before they scroll in; the final still at 400 px. The hero waited for `requestIdleCallback`; it no longer does (see "Hero startup and story frame pacing" below).
- **Shaders compiled in parallel.** `renderer.compileAsync` (KHR_parallel_shader_compile) runs before each canvas's first frame. At 4× CPU the hero's largest first-frame task fell from 1,131 ms to 551 ms on a cold GPU shader cache.
- **Smaller stand artwork textures.** 1000×1408 → 768×1081.
- **Mono font no longer preloaded.**

Remaining cost: three.js (617 KB uncompressed) still parses and the hero's first frame still runs on the main thread after load. Under Lighthouse's 4× CPU throttling that is about 2.3 s of blocking time. See the "Known limitations" section in the main README.

Correction: the "story scroll frame time" row above timed `requestAnimationFrame` callbacks, not frames the story canvas rendered. The probe's `scrollTo(0, y)` was also turned into a smooth scroll by `html { scroll-behavior: smooth }`. Both are fixed in `scripts/perf.mjs` (instant scrolls; `storyCanvasFrames`), and the story's real rate is in the next section.

## Hero startup and story frame pacing

`before-hero-story.json` / `after-hero-story.json`: `node scripts/perf-frames.mjs <label> http://localhost:3100 --profiles=desktop,mobile,mobile-4x`. The probe uses the same machine and GPU as above (GTX 1650, ANGLE/D3D11), with Playwright Chromium 159 headless shell on a localhost production build and no network throttling.
- **desktop:** 1440×900, DPR 1.
- **mobile:** emulated Pixel 7 (412×839, DPR 2.625, touch), no CPU throttling.
- **mobile-4x:** the same emulation with 4× CPU throttling (CDP).

None of these is a physical phone. The probe counts frames the story canvas actually rendered (one per synchronous WebGL render), separately from `requestAnimationFrame` callbacks. Scroll position is a function of elapsed time, so a dropped frame shows as a gap rather than a longer run. "min/s" is the fewest story frames in any full second of the scroll.

**Hero (cold load / reload, ms from navigation)**

| Profile | Before: 3D fully visible | After: first frame → fully visible | Illustration shown first? before → after | LCP before → after | TBT before → after |
| --- | --- | --- | --- | --- | --- |
| desktop cold | 2,106 | 1,264 → 1,455 | yes → no | 1,644 → 384 | 553 → 412 |
| desktop reload | 1,093 | 541 → 734 | yes → no | 644 → 56 | 76 → 75 |
| mobile cold | 1,243 | 741 → 930 | yes → no | 160 → 156 | 64 → 72 |
| mobile reload | 1,101 | 563 → 758 | yes → no | 64 → 60 | 86 → 55 |
| mobile-4x cold | 2,448 | 2,037 → 2,276 | yes → no | 384 → 380 | 901 → 954 |
| mobile-4x reload | 1,726 | 1,132 → 1,362 | yes → no | 196 → 200 | 235 → 263 |

CLS is 0 in every run. "Fully visible" means the canvas's effective opacity reached 1, including the hero `.rise` entrance and the 300 ms fade. TBT moves by -1 to +53 ms on cold loads. The three.js chunk now starts at module load instead of at idle, so more of its parse falls inside the load window. Across this session's runs, mobile-4x reload TBT ranged from 263 to 321 ms after the change and from 235 to 276 ms before it.

**Story, warmed (story fps / min per second / p95 gap ms / max gap ms)**

| Pass | desktop before | desktop after | mobile before | mobile after | mobile-4x before | mobile-4x after |
| --- | --- | --- | --- | --- | --- | --- |
| slow down, 8 s | 30 / 30 / 34.3 / 35 | 59.8 / 59 / 18.2 / 27 | 30 / 30 / 34.9 / 36 | 59.9 / 59 / 17.9 / 34 | 29.9 / 29 / 35.0 / 37 | 59.9 / 59 / 18.1 / 35 |
| fast up, 2 s | 29.5 / 29 / 35.0 / 52 | 58.5 / 58 / 18.1 / 49 | 29.3 / 29 / 34.6 / 65 | 58.6 / 58 / 18.1 / 49 | 29.3 / 29 / 34.4 / 48 | 58.4 / 57 / 18.3 / 53 |
| fast down, 2 s | 29.8 / 30 / 34.4 / 35 | 59.4 / 59 / 19.8 / 24 | 30 / 30 / 34.6 / 35 | 59.1 / 59 / 22.3 / 31 | 29.8 / 30 / 34.3 / 35 | 59.6 / 60 / 18.3 / 32 |
| 5 reversals, 4 s | 29.7 / 29 / 35.0 / 56 | 58.8 / 56 / 18.3 / 49 | 29.6 / 29 / 34.6 / 67 | 58.8 / 56 / 18.3 / 50 | 29.6 / 29 / 35.1 / 49 | 59.5 / 59 / 18.1 / 32 |
| move-stop-move, 4 s | 29.6 / 29 / 34.5 / 64 | 59.5 / 58 / 18.0 / 36 | 29.9 / 29 / 34.3 / 68 | 59.3 / 58 / 18.0 / 50 | 29.6 / 29 / 34.7 / 67 | 59.5 / 59 / 18.2 / 33 |
| wheel bursts | 29.2 / 29 / 35.2 / 55 | 55.8 / 53 / 32.1 / 50 | 25.2 / 29 / 54.4 / 200 | 49.3 / 57 / 20.0 / 202 | 24.9 / 28 / 52.8 / 200 | 48.7 / 55 / 26.8 / 202 |

After the change there are no long tasks inside any warmed pass on any profile. Before it, the time-driven passes had 18–103 gaps over 33 ms each. After it they have at most one, and the wheel passes have 2–3.

The remaining single gaps of 34–53 ms fall at direction changes and stops, while browser callbacks stay at 16.7 ms. The story renders only when GSAP's scrub moves progress. These gaps are consistent with the scrub easing to rest, but that cause has not been isolated. The wheel pass sends discrete bursts, and Playwright waits between events. Its ~200 ms gaps appear before and after the change, with browser callbacks at most 33 ms, so they are not main-thread stalls.

**Story, cold entry: scroll continuously from load into the story, 3 s**

| Profile | Before: first story frame | After: first story frame | After, from first frame: fps / min per second / p95 / max |
| --- | --- | --- | --- |
| desktop | 3,418 ms (after scrolling stopped; 0 frames while scrolling) | 1,066 ms | 60.4 / 60 / 18.1 / 31 |
| mobile | 3,380 ms (0 frames while scrolling) | 794 ms | 60.6 / 60 / 18.0 / 39 |
| mobile-4x | 4,089 ms (0 frames while scrolling) | 2,106 ms | 59.2 / 59 / 18.2 / 35 |

Causes found, and their fixes:
- **Story drew every other frame (30 fps at 60 Hz).** GSAP's ticker called R3F `invalidate()`, and R3F then scheduled its own `requestAnimationFrame` a frame later. With the two callbacks interleaved, R3F's loop stopped and restarted on alternate frames. Fix: `StoryCanvas` gives the scroll driver `state.advance()`, so each GSAP tick renders in the same frame.
- **Canvases not created while the user keeps scrolling.** R3F's default `resize` options give react-use-measure a 50 ms scroll debounce, and that library routes its ResizeObserver through the same debounce. Each scroll event reset the timer, the canvas stayed 0×0, and R3F only created the renderer after scrolling stopped. This affected the hero and story alike. Fix: `resize={CANVAS_RESIZE}` (`{ scroll: false, debounce: 0 }`) on every `<Canvas>`.
- **Hero gated on idle, revealed on a guess, illustration flashed first.** The idle gate is removed. The three.js chunk starts downloading when `ProductStage`'s module runs, and `tt:hero:chunk` shows it done before hydration finishes. The reveal now follows `FirstFrame`, which watches three's frame counter, instead of two `requestAnimationFrame` calls followed by a 700 ms crossfade. The illustration is hidden by an `opacity-0` class in the server markup and shown only without WebGL or on failure. Without JavaScript, a `<noscript>` copy shows. (An earlier version hid it with a stylesheet rule under `@media (scripting: enabled)`. A dev server serving stale CSS showed the flat stand on every reload, and browsers without that media query would have done the same.)
- **Showcase context created mid-story.** At 4× CPU this caused 81 + 50 ms long tasks at story progress ≈ 0.76. The showcase now waits for a scroll pause, or for actual visibility (`useNearViewport(…, calm)`).
- **Renderer creation failure crashed the whole page** (found by the new init-failure test). three's synchronous throw escaped React error boundaries. Fix: `createRenderer` returns a rejected promise on failure, which R3F turns into a render error, and `SceneBoundary` catches it. An always-async renderer was tried first and reverted, because R3F suspends and React's 300 ms Suspense throttle delayed the hero by about 300 ms.
