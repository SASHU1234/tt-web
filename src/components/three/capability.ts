"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * True once the element comes within `margin` of the viewport (stays true).
 * Used to create WebGL contexts lazily: each one costs shader compiles and texture uploads on the main thread.
 */
export function useNearViewport(ref: RefObject<Element | null>, enabled = true, margin = "100% 0px") {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!enabled || near || !ref.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, enabled, near, margin]);
  return near;
}

/** True after the browser has been idle once (or after `timeout` ms), so heavy work skips the critical load path. */
export function useIdle(timeout = 2000) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(() => setIdle(true), { timeout });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(() => setIdle(true), 300); // Safari has no requestIdleCallback
    return () => clearTimeout(id);
  }, [timeout]);
  return idle;
}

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
