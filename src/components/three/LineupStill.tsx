"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { StandIllustration } from "./StandIllustration";
import { useNearViewport, useWebGL } from "./capability";
import { SceneBoundary } from "./SceneBoundary";

const LineupScene = dynamic(() => import("./LineupScene"), { ssr: false });

/** Both stands side by side. WebGL context is only created when the block nears the viewport. */
export function LineupStill({ className = "" }: { className?: string }) {
  const webgl = useWebGL();
  const box = useRef<HTMLDivElement>(null);
  const near = useNearViewport(box, webgl, "400px");
  const [ready, setReady] = useState(false);

  return (
    <div ref={box} className={`relative ${className}`}>
      <div className={`absolute inset-0 grid grid-cols-2 items-end gap-2 px-[8%] pb-[6%] transition-opacity duration-700 ${ready ? "opacity-0" : ""}`}>
        <StandIllustration variant="nfc" className="w-full" />
        <StandIllustration variant="nfc-qr" className="w-full" />
      </div>
      {near && (
        <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "" : "opacity-0"}`}>
          <SceneBoundary>
            <LineupScene onReady={() => setReady(true)} />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}
