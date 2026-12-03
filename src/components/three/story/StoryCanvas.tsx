"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
  AdditiveBlending,
  Vector3,
  type CanvasTexture,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type PerspectiveCamera,
  type PointLight,
  type SpotLight,
} from "three";
import { Stand } from "../Stand";
import { Phone } from "../Phone";
import { Studio } from "../Studio";
import { FirstFrame, Warmup, createRenderer } from "../Warmup";
import { CANVAS_RESIZE } from "../capability";
import { drawScreen } from "../artwork";
import { CARD_NORMAL, CARD_Q, TAP, createPose, pose, type Pose } from "./timeline";

export type Progress = RefObject<{ p: number }>;

const labelAnchor = new Vector3();

function Rig({ progress, labels }: { progress: Progress; labels: RefObject<(HTMLElement | null)[]> }) {
  const poseRef = useRef<Pose>(null);
  const phone = useRef<Group>(null);
  const stand1 = useRef<Group>(null);
  const stand2 = useRef<Group>(null);
  const rings = useRef<(Mesh | null)[]>([]);
  const glow = useRef<PointLight>(null);
  const sweep = useRef<SpotLight>(null);
  const screenTex = useRef<CanvasTexture>(null);
  const [screenCanvas] = useState(() => document.createElement("canvas"));
  const screenKey = useRef("");
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    document.fonts?.ready.then(() => {
      screenKey.current = ""; // redraw with the web font
      invalidate();
    });
  }, [invalidate]);

  useFrame((state) => {
    const camera = state.camera as PerspectiveCamera;
    const { width, height } = state.size;
    const mobile = width < 768;
    poseRef.current ??= createPose();
    const pse = pose(progress.current.p, mobile, poseRef.current);

    camera.position.copy(pse.camPos);
    camera.lookAt(pse.camTarget);
    camera.fov = pse.fov;
    camera.setViewOffset(width, height, -pse.shiftX * width, -pse.shiftY * height, width, height);
    camera.updateProjectionMatrix();

    if (phone.current) {
      phone.current.visible = pse.phoneVisible;
      phone.current.position.copy(pse.phonePos);
      phone.current.quaternion.copy(pse.phoneQuat);
    }
    if (stand1.current) {
      stand1.current.position.copy(pse.stand1Pos);
      stand1.current.rotation.y = pse.stand1Rot;
    }
    if (stand2.current) {
      stand2.current.visible = pse.stand2Visible;
      stand2.current.position.copy(pse.stand2Pos);
      stand2.current.rotation.y = pse.stand2Rot;
    }
    rings.current.forEach((m, i) => {
      if (!m) return;
      const w = pse.waves[i];
      m.visible = w.opacity > 0;
      m.scale.setScalar(w.scale);
      (m.material as MeshBasicMaterial).opacity = w.opacity;
    });
    if (glow.current) glow.current.intensity = pse.glow * 3;
    if (sweep.current) {
      sweep.current.position.x = pse.sweepX;
      sweep.current.intensity = pse.sweep * 110;
    }
    state.scene.environmentIntensity = pse.env;

    const key = `${pse.screen}:${Math.round(pse.screenT * 24)}`;
    if (key !== screenKey.current && screenTex.current) {
      screenKey.current = key;
      drawScreen(screenCanvas, pse.screen, pse.screenT);
      screenTex.current.needsUpdate = true;
    }

    // Product name labels follow the stands in screen space.
    [stand1.current, stand2.current].forEach((s, i) => {
      const el = labels.current?.[i];
      if (!s || !el) return;
      labelAnchor.set(0, -0.12, 0.35).add(s.position).project(camera);
      el.style.opacity = String(pse.labels);
      el.style.transform = `translate(${(labelAnchor.x * 0.5 + 0.5) * width}px, ${(-labelAnchor.y * 0.5 + 0.5) * height}px) translate(-50%, 0)`;
    });
  });

  return (
    <>
      <Studio lite={typeof window !== "undefined" && window.innerWidth < 768} />
      <spotLight ref={sweep} position={[-3, 3.5, 3]} angle={0.35} penumbra={1} intensity={0} />
      <Stand ref={stand1} variant="nfc" />
      <Stand ref={stand2} variant="nfc-qr" />
      <Phone ref={phone} screen={screenCanvas} screenRef={screenTex} />

      <group position={TAP.clone().addScaledVector(CARD_NORMAL, 0.004)} quaternion={CARD_Q}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} ref={(m) => void (rings.current[i] = m)} visible={false}>
            <ringGeometry args={[0.96, 1, 96]} />
            <meshBasicMaterial color="#4285f4" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
        <pointLight ref={glow} position={[0, 0, 0.15]} color="#8ab4ff" intensity={0} distance={1.2} />
      </group>
    </>
  );
}

/**
 * Hands the scroll driver a function that renders this canvas synchronously. The driver calls it
 * from GSAP's ticker (inside requestAnimationFrame), so each progress update is drawn in the same
 * frame. Going through invalidate() instead let R3F schedule its own requestAnimationFrame: with
 * GSAP's tick interleaved, R3F drew only every other frame, 30 fps on a 60 Hz display (docs/perf).
 * Renders for other reasons (resize, web font loaded) still go through invalidate().
 */
function Driver({ warm, onReady }: { warm: boolean; onReady: (render: () => void) => void }) {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    if (!warm) return;
    onReady(() => advance(performance.now()));
    return () => onReady(() => {});
  }, [warm, advance, onReady]);
  return null;
}

export default function StoryCanvas({
  progress,
  labels,
  onReady,
}: {
  progress: Progress;
  labels: RefObject<(HTMLElement | null)[]>;
  onReady: (render: () => void) => void;
}) {
  const mobile = typeof window !== "undefined" && window.innerWidth < 768;
  const [warm, setWarm] = useState(false);
  const onWarm = useCallback(() => setWarm(true), []);
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      resize={CANVAS_RESIZE}
      dpr={mobile ? [1, 1.5] : [1, 1.75]}
      frameloop={warm ? "demand" : "never"}
      camera={{ fov: 30, near: 0.1, far: 50, position: [0, 1, 6] }}
      gl={createRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })}
      onCreated={() => performance.mark("tt:story:created")}
      aria-hidden
    >
      <Rig progress={progress} labels={labels} />
      <Warmup onDone={onWarm} name="story" />
      <FirstFrame name="story" />
      <Driver warm={warm} onReady={onReady} />
    </Canvas>
  );
}
