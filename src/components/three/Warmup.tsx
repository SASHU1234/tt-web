"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/**
 * Compiles every shader in the scene with three's compileAsync (KHR_parallel_shader_compile,
 * where supported) before the canvas starts rendering, so the first frame doesn't block the
 * main thread on synchronous shader compilation. Measured: docs/perf (hero first-frame long task).
 */
export function Warmup({ onDone }: { onDone: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    gl.compileAsync(scene, camera)
      .catch(() => {}) // fall back to compiling on first render
      .then(() => {
        if (!live) return;
        onDone(); // caller switches frameloop from "never"
        requestAnimationFrame(() => invalidate()); // first frame for demand-driven canvases
      });
    return () => {
      live = false;
    };
  }, [gl, scene, camera, invalidate, onDone]);
  return null;
}
