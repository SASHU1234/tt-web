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
- **WebGL canvases created only when needed.** Story and showcase canvases are created one viewport before they scroll in; the final still at 400 px. The hero waits for `requestIdleCallback`.
- **Shaders compiled in parallel.** `renderer.compileAsync` (KHR_parallel_shader_compile) runs before each canvas's first frame. At 4× CPU the hero's largest first-frame task fell from 1,131 ms to 551 ms on a cold GPU shader cache.
- **Smaller stand artwork textures.** 1000×1408 → 768×1081.
- **Mono font no longer preloaded.**

Remaining cost: three.js (617 KB uncompressed) still parses and the hero's first frame still runs on the main thread after load. Under Lighthouse's 4× CPU throttling that is about 2.3 s of blocking time. See the "Known limitations" section in the main README.
