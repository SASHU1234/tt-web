"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useRef, useState, type RefObject } from "react";
import type { Group } from "three";
import type { ProductId } from "@/config/site";
import { Stand } from "./Stand";
import { Studio } from "./Studio";
import { Warmup, createRenderer } from "./Warmup";
import { CANVAS_RESIZE } from "./capability";

/** Eases each stand toward the requested yaw; renders only while moving (demand frameloop). */
function Turntable({ variant, yaw }: { variant: ProductId; yaw: RefObject<number> }) {
  const nfc = useRef<Group>(null);
  const qr = useRef<Group>(null);
  const current = useRef<number | null>(null);

  useFrame((state) => {
    const target = yaw.current;
    current.current ??= target;
    current.current += (target - current.current) * 0.16;
    if (Math.abs(target - current.current) < 0.0005) current.current = target;
    else state.invalidate();
    for (const [g, id] of [[nfc.current, "nfc"], [qr.current, "nfc-qr"]] as const) {
      if (!g) continue;
      g.visible = variant === id;
      g.rotation.y = current.current;
    }
  });

  return (
    <>
      <Stand ref={nfc} variant="nfc" />
      <Stand ref={qr} variant="nfc-qr" />
    </>
  );
}

export default function ShowcaseScene({
  variant,
  yaw,
  onReady,
}: {
  variant: ProductId;
  yaw: RefObject<number>;
  onReady: (invalidate: () => void) => void;
}) {
  const [warm, setWarm] = useState(false);
  const invalidate = useRef<() => void>(() => {});
  const onWarm = useCallback(() => {
    setWarm(true);
    onReady(invalidate.current); // reveal only once shaders are compiled
  }, [onReady]);
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      resize={CANVAS_RESIZE}
      frameloop={warm ? "demand" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 1.05, 5.1], fov: 30 }}
      gl={createRenderer({ antialias: true, alpha: true })}
      onCreated={({ camera, invalidate: inv }) => {
        camera.lookAt(0, 0.8, 0);
        invalidate.current = inv;
      }}
      aria-hidden
    >
      <Studio lite shadow={0.55} />
      <Turntable variant={variant} yaw={yaw} />
      <Warmup onDone={onWarm} />
    </Canvas>
  );
}
