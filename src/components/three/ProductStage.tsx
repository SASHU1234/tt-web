"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { ProductId } from "@/config/site";
import { StandIllustration } from "./StandIllustration";
import { useIdle, useWebGL } from "./capability";

// Heavy three.js bundle loads only on the client, only when WebGL works.
const StandScene = dynamic(() => import("./StandScene"), { ssr: false });

/**
 * Hero 3D boundary. The illustration shows immediately (server render, no-WebGL,
 * and while three.js loads); the WebGL stand fades in over it once its first frame is ready.
 */
export function ProductStage({ variant = "nfc", className = "" }: { variant?: ProductId; className?: string }) {
  // Wait for an idle moment: the illustration is already painted, so the 3D stand never delays first render.
  const webgl = useWebGL();
  const idle = useIdle();
  const canRender3D = webgl && idle;
  const [ready, setReady] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <StandIllustration
        variant={variant}
        className={`absolute inset-0 size-full p-[12%] transition-opacity duration-700 ease-out ${ready ? "opacity-0" : ""}`}
      />
      {canRender3D && (
        <div className={`absolute inset-0 transition-opacity duration-700 ease-out ${ready ? "" : "opacity-0"}`}>
          <StandScene variant={variant} onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}
