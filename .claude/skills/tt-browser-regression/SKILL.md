---
name: tt-browser-regression
description: Run this site's browser regression pass - production build, desktop and emulated mobile before/after measurements, hash-link and reload checks, accessibility and no-WebGL fallbacks, and the repo's lint, type, unit, clearance and Playwright suites. Use before handing back any change to the home page, 3D scenes, scroll story, navigation or quote flow.
---

# TT browser regression

## 1. Before/after measurements

1. For the "before" run, stash or check out the base commit first. Build and serve: `npm run build`, then `npm run start -- -p 3100`. Run `npm run build` again after every source change: `next start` serves the last build.
2. `node scripts/perf-frames.mjs before-<topic> http://localhost:3100 --profiles=desktop,mobile,mobile-4x`.
3. Apply the change, rebuild, and run the same command with `after-<topic>`. Results land in `docs/perf/<label>.json`.
4. Report the environment the probe prints: GPU renderer, viewport, DPR, and throttling. `mobile` and `mobile-4x` are emulated Pixel 7 profiles, not physical phones; say so. Story target: at least 30 rendered story-canvas frames in every full second of motion, and a p95 gap of 33.3 ms or less. Report the longest gaps separately.

## 2. Look at it

Open `http://localhost:3100/` in the in-app browser (or Chrome) and check these:
- the hero stand on a cold load, with no flat illustration first;
- story captions at several progress points;
- `/#how-it-works` and `/#quote` entered directly;
- a reload in the middle of the story, which should resume at the same caption;
- fast reverse scrolling.

The pane may be in the background, which throttles rAF. Take timings from the probe, not from the pane.

## 3. Suites (all must pass)

```
npm run lint
npx tsc --noEmit
npm test
npm run check:clearance
npm run build
npx playwright test e2e/story.spec.ts e2e/site.spec.ts --project=chromium
npx playwright test e2e/mobile.spec.ts --project=mobile-chromium
```

Playwright builds its own servers (`.next-e2e`, `.next-e2e-nocontact` on ports 3200 and 3201). Firefox and WebKit projects exist; run them when the change touches shared UI. These tests cover the fallbacks: reduced motion, no WebGL (`getContext` returns null), scene init failure, no JavaScript, and WebGL context loss and restore.

## 4. Hand-off

List confirmed causes, changed files, before/after tables with the environment, test results, and any acceptance criterion that was not met or was only covered by emulation.
