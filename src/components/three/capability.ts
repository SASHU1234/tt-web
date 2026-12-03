"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

const QUIET_MS = 150;

/**
 * True once the element comes within `margin` of the viewport (stays true).
 * Used to create WebGL contexts lazily: each one costs shader compiles and texture uploads on the main thread.
 *
 * With `calm`, once near it also waits for scrolling to pause for QUIET_MS (or for the element to
 * actually enter the viewport). For scenes below the story: creating their context mid-scroll put
 * 50–80 ms long tasks into the story's frames (4x CPU, docs/perf). Such scenes need a placeholder.
 */
export function useNearViewport(ref: RefObject<Element | null>, enabled = true, margin = "100% 0px", calm = false) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || near || !el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = () => setNear(true);
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(done, QUIET_MS);
    };
    let waiting = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        if (!calm) return done();
        if (waiting) return;
        waiting = true;
        addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      },
      { rootMargin: margin },
    );
    const onScreen = calm ? new IntersectionObserver(([e]) => e.isIntersecting && done()) : null;
    io.observe(el);
    onScreen?.observe(el);
    return () => {
      io.disconnect();
      onScreen?.disconnect();
      removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, [ref, enabled, near, margin, calm]);
  return near;
}

/**
 * `resize` prop for every <Canvas>. R3F's default measures its container with react-use-measure
 * and a 50 ms scroll debounce, and that library sends its ResizeObserver callback through the same
 * debounce: each scroll event restarts the timer. A canvas mounted while the user keeps scrolling
 * stays 0×0, so R3F doesn't create the renderer until scrolling stops (about 3 s in the cold-entry
 * probe, docs/perf). No scene here needs page-relative bounds: R3F events use offsetX/offsetY.
 */
export const CANVAS_RESIZE = { scroll: false, debounce: 0 } as const;

let webgl: boolean | undefined;
export function hasWebGL() {
  if (webgl === undefined) {
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") ?? c.getContext("webgl"));
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

const REDUCED = "(prefers-reduced-motion: reduce)";
export const prefersReducedMotion = () => window.matchMedia(REDUCED).matches;

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** False on the server and on first paint, so SEO/no-JS always gets the static version. */
export const useWebGL = () => useSyncExternalStore(subscribe, hasWebGL, () => false);
export const useCinematic = () =>
  useSyncExternalStore(subscribe, () => hasWebGL() && !prefersReducedMotion(), () => false);
