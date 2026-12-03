"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useState } from "react";
import { Stand } from "./Stand";
import { Studio } from "./Studio";
import { Warmup, createRenderer } from "./Warmup";
import { CANVAS_RESIZE } from "./capability";

/** Static two-stand still: renders on mount and resize only (demand frameloop, no animation). */
export default function LineupScene({ onReady }: { onReady: () => void }) {
  const [warm, setWarm] = useState(false);
  const onWarm = useCallback(() => {
    setWarm(true);
    requestAnimationFrame(() => requestAnimationFrame(onReady));
  }, [onReady]);
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      resize={CANVAS_RESIZE}
      frameloop={warm ? "demand" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 1.1, 6.2], fov: 26 }}
      gl={createRenderer({ antialias: true, alpha: true })}
      onCreated={({ camera }) => {
        camera.lookAt(0, 0.72, 0);
      }}
      aria-hidden
    >
      <Studio lite />
      <group position={[-0.74, 0, 0]} rotation={[0, 0.2, 0]}>
        <Stand variant="nfc" />
      </group>
      <group position={[0.74, 0, 0]} rotation={[0, -0.2, 0]}>
        <Stand variant="nfc-qr" />
      </group>
      <Warmup onDone={onWarm} />
    </Canvas>
  );
}
