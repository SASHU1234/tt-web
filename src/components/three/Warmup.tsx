"use client";

import { addAfterEffect, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { WebGLRenderer, type WebGLRendererParameters } from "three";

/**
 * `gl` prop for <Canvas>: the renderer R3F would create. When the browser refuses a WebGL context,
 * three throws; thrown synchronously that escaped every error boundary and replaced the whole page
 * with the error screen. R3F routes a *rejected* renderer promise to a render-time error that
 * SceneBoundary catches, so failures are returned that way. Success stays synchronous: an async
 * renderer makes R3F suspend, and React holds a Suspense reveal for 300 ms (measured, docs/perf).
 */
export const createRenderer = (params: WebGLRendererParameters = {}) =>
  ((defaults: WebGLRendererParameters) => {
    try {
      return new WebGLRenderer({ ...defaults, ...params });
    } catch (error) {
      return Promise.reject(error);
    }
  }) as (defaults: WebGLRendererParameters) => WebGLRenderer;

/**
 * Compiles every shader in the scene with three's compileAsync (KHR_parallel_shader_compile,
 * where supported) before the canvas starts rendering, so the first frame doesn't block the
 * main thread on synchronous shader compilation. Measured: docs/perf (hero first-frame long task).
 * Leaves `tt:<name>:warmup` in the performance timeline for the probes in scripts/.
 */
export function Warmup({ onDone, name = "scene" }: { onDone: () => void; name?: string }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    const t0 = performance.now();
    gl.compileAsync(scene, camera)
      .catch(() => {}) // fall back to compiling on first render
      .then(() => {
        if (!live) return;
        performance.measure(`tt:${name}:warmup`, { start: t0 });
        onDone(); // caller switches frameloop from "never"
        requestAnimationFrame(() => invalidate()); // first frame for demand-driven canvases
      });
    return () => {
      live = false;
    };
  }, [gl, scene, camera, invalidate, onDone, name]);
  return null;
}

/**
 * Calls `onFrame` once, right after this canvas has rendered its first frame (three's frame
 * counter has moved). The canvas is composited with that frame, so revealing it from here never
 * shows an empty canvas. Leaves `tt:<name>:first-frame` in the performance timeline.
 */
export function FirstFrame({ onFrame, name = "scene" }: { onFrame?: () => void; name?: string }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let done = false;
    const off = addAfterEffect(() => {
      if (done || gl.info.render.frame === 0) return;
      done = true;
      performance.mark(`tt:${name}:first-frame`);
      onFrame?.();
      off();
    });
    return off;
  }, [gl, onFrame, name]);
  return null;
}
