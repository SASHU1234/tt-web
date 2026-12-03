"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

/**
 * Procedural product-photography studio: softbox key, strip fill and rim in an
 * environment map (rendered once, no HDRI download), plus matching direct lights.
 * Neutral white light only — tinted rims read as a blue cast on the black finishes.
 */
export function Studio({ lite = false, shadow = 0.65 }: { lite?: boolean; shadow?: number }) {
  return (
    <>
      <Environment resolution={lite ? 128 : 256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[2.5, 3, 3]} rotation={[-0.6, 0.6, 0]} scale={[3, 2.2, 1]} />
        <Lightformer form="rect" intensity={1} position={[-4, 1.2, 2]} rotation={[0, Math.PI / 2.4, 0]} scale={[1, 5, 1]} />
        <Lightformer form="rect" intensity={2} position={[0, 2, -5]} rotation={[0, Math.PI, 0]} scale={[6, 0.8, 1]} />
        <Lightformer form="ring" intensity={0.35} position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={4} />
      </Environment>
      <directionalLight position={[3, 5, 4]} intensity={1.5} />
      <directionalLight position={[-4, 2, 2]} intensity={0.3} />
      <directionalLight position={[0, 3, -5]} intensity={0.9} />
      <ContactShadows position={[0, 0.001, 0]} opacity={shadow} scale={10} blur={2.4} far={2.5} resolution={lite ? 256 : 512} />
    </>
  );
}
