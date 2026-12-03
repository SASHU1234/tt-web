"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Group } from "three";
import type { ProductId } from "@/config/site";
import { Stand } from "./Stand";
import { Studio } from "./Studio";
import { CANVAS_RESIZE, prefersReducedMotion } from "./capability";
import { FirstFrame, Warmup, createRenderer } from "./Warmup";

function Sway({ animate, variant }: { animate: boolean; variant: ProductId }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = -0.35 + (animate ? Math.sin(clock.elapsedTime * 0.35) * 0.3 : 0);
  });
  return <Stand ref={ref} variant={variant} />;
}

/**
 * Hero stand. Renders continuously only while on screen and motion is allowed.
 * `onReady` fires after the first real frame has rendered (not on a timer), so the caller can
 * reveal the canvas without ever showing it empty.
 */
export default function StandScene({ variant, onReady }: { variant: ProductId; onReady?: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [animate] = useState(() => !prefersReducedMotion());
  const [warm, setWarm] = useState(false);
  const onWarm = useCallback(() => setWarm(true), []);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden>
      <Canvas
        resize={CANVAS_RESIZE}
        dpr={[1, 1.75]}
        camera={{ position: [0, 1.05, 4.8], fov: 30 }}
        onCreated={({ camera }) => {
          performance.mark("tt:hero:created");
          camera.lookAt(0, 0.76, 0);
        }}
        frameloop={!warm ? "never" : animate && visible ? "always" : "demand"}
        gl={createRenderer({ antialias: true, alpha: true })}
      >
        <Studio lite />
        <Sway animate={animate} variant={variant} />
        <Warmup onDone={onWarm} name="hero" />
        <FirstFrame onFrame={onReady} name="hero" />
      </Canvas>
    </div>
  );
}
