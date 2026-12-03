"use client";

import type { Ref } from "react";
import { SRGBColorSpace, type CanvasTexture, type Group } from "three";
import { PHONE } from "./dimensions";
import { geometries } from "./geometry";

/**
 * Generic procedural smartphone (not modelled on a specific brand).
 * Screen content is a separate texture so the timeline can swap states.
 * Local axes: +z = screen, -z = back, +y = top. NFC antenna sits at PHONE.antennaY on the back.
 */
export function Phone({
  screen,
  screenRef,
  ref,
}: {
  screen: HTMLCanvasElement;
  screenRef?: Ref<CanvasTexture>;
  ref?: Ref<Group>;
}) {
  const geo = geometries();
  const { depth, bump, w } = PHONE;
  const back = -depth / 2;

  return (
    <group ref={ref}>
      <mesh geometry={geo.phoneBody}>
        {/* ExtrudeGeometry groups: 0 = front/back caps, 1 = side walls */}
        <meshPhysicalMaterial attach="material-0" color="#0b0b0c" roughness={0.22} clearcoat={1} clearcoatRoughness={0.15} />
        <meshStandardMaterial attach="material-1" color="#8d9096" metalness={1} roughness={0.32} />
      </mesh>

      <mesh geometry={geo.phoneScreen} position={[0, 0, depth / 2 + 0.0012]}>
        <meshBasicMaterial toneMapped={false}>
          <canvasTexture ref={screenRef} attach="map" args={[screen]} colorSpace={SRGBColorSpace} anisotropy={8} />
        </meshBasicMaterial>
      </mesh>
      <mesh geometry={geo.phoneGlass} position={[0, 0, depth / 2 + 0.0024]}>
        <meshPhysicalMaterial color="#000" transparent opacity={0.05} roughness={0.04} clearcoat={1} envMapIntensity={2} />
      </mesh>

      {/* camera module */}
      <group position={[-w / 2 + 0.2, PHONE.h / 2 - 0.2, back]}>
        <mesh geometry={geo.cameraBump}>
          <meshPhysicalMaterial color="#141416" roughness={0.3} clearcoat={1} />
        </mesh>
        {[
          [-0.055, 0.055],
          [-0.055, -0.055],
          [0.06, 0],
        ].map(([x, y]) => (
          <mesh key={`${x}${y}`} position={[x, y, -bump - 0.004]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.046, 0.008, 32]} />
            <meshPhysicalMaterial color="#050507" roughness={0.05} metalness={0.4} clearcoat={1} />
          </mesh>
        ))}
      </group>

      {/* side buttons */}
      <mesh position={[w / 2 + 0.003, 0.22, 0]}>
        <boxGeometry args={[0.01, 0.2, 0.035]} />
        <meshStandardMaterial color="#8d9096" metalness={1} roughness={0.3} />
      </mesh>
      {[0.32, 0.17].map((y) => (
        <mesh key={y} position={[-w / 2 - 0.003, y, 0]}>
          <boxGeometry args={[0.01, 0.11, 0.035]} />
          <meshStandardMaterial color="#8d9096" metalness={1} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}
