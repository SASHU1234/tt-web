"use client";

import dynamic from "next/dynamic";
import { useCallback, useState, useSyncExternalStore } from "react";
import type { ProductId } from "@/config/site";
import { SceneBoundary } from "./SceneBoundary";
import { StandIllustration } from "./StandIllustration";
import { useWebGL } from "./capability";

// Start fetching the three.js chunk as soon as this module runs in the browser (it is part of the
// page's client bundle, so that is before hydration), instead of after the first client render.
// The cheap API check avoids the download on browsers with no WebGL at all.
if (typeof window !== "undefined" && "WebGLRenderingContext" in window) {
  performance.mark("tt:hero:chunk-start");
  import("./StandScene").then(
    () => performance.measure("tt:hero:chunk", "tt:hero:chunk-start"),
    () => {}, // the dynamic() below retries and the error boundary falls back
  );
}

// Same module as above: the browser reuses the in-flight request.
const StandScene = dynamic(() => import("./StandScene"), { ssr: false });

const noop = () => () => {};
/** False while hydrating (matches the server HTML), true afterwards. */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/**
 * Hero 3D boundary. On WebGL browsers the stage stays empty (same size) until the live stand has
 * drawn its first frame, then fades in; the flat illustration never flashes first. The illustration
 * is shown without JavaScript (CSS `scripting` media query), without WebGL, and if the scene fails.
 */
export function ProductStage({ variant = "nfc", className = "" }: { variant?: ProductId; className?: string }) {
  const hydrated = useHydrated();
  const webgl = useWebGL();
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const onReady = useCallback(() => setStatus((s) => (s === "loading" ? "ready" : s)), []);
  const onError = useCallback(() => setStatus("failed"), []);
  const fallback = hydrated && (!webgl || status === "failed");
  return (
    <div className={`relative ${className}`}>
      {/* Kept in the accessibility tree (opacity, not visibility): it names what the canvas shows.
          Also hidden explicitly once the 3D is up, for browsers without the `scripting` media query
          (it would show through the transparent canvas). */}
      <div
        className={`stage-fallback absolute inset-0 ${status === "ready" ? "opacity-0" : ""}`}
        data-show={fallback ? "" : undefined}
      >
        <StandIllustration variant={variant} className="size-full p-[12%]" />
      </div>
      {webgl && status !== "failed" && (
        <div className={`absolute inset-0 transition-opacity duration-300 ease-out ${status === "ready" ? "" : "opacity-0"}`}>
          <SceneBoundary onError={onError}>
            <StandScene variant={variant} onReady={onReady} />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}
