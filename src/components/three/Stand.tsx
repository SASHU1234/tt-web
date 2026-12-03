"use client";

import { useEffect, useMemo, type Ref } from "react";
import { CanvasTexture, SRGBColorSpace, type Group } from "three";
import { site, type ProductId } from "@/config/site";
import { STAND } from "./dimensions";
import { geometries } from "./geometry";
import { drawStandArtwork } from "./artwork";

/**
 * Procedural NFC stand (PROVISIONAL geometry, see dimensions.ts).
 * Replace with the product GLB when `product.model` is supplied.
 */
export function Stand({ variant, ref }: { variant: ProductId; ref?: Ref<Group> }) {
  const geo = geometries();
  const { card, base, slot, tilt, pivotZ } = STAND;

  const artwork = useMemo(() => {
    const canvas = document.createElement("canvas");
    drawStandArtwork(canvas, variant, site.brand.name);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [variant]);

  useEffect(() => {
    // Redraw once web fonts are ready so the artwork uses the page typeface.
    let live = true;
    document.fonts?.ready.then(() => {
      if (!live) return;
      drawStandArtwork(artwork.image as HTMLCanvasElement, variant, site.brand.name);
      artwork.needsUpdate = true;
    });
    return () => {
      live = false;
      artwork.dispose();
    };
  }, [artwork, variant]);

  return (
    <group ref={ref}>
      <mesh geometry={geo.base} position={[0, base.h / 2, 0]}>
        {/* Satin black base: low env response so its large top face stays dark; bevels still catch the key light. */}
        <meshStandardMaterial color="#0b0b0b" roughness={0.62} metalness={0.1} envMapIntensity={0.35} />
      </mesh>
      {/* slot line */}
      <mesh position={[0, base.h + 0.001, pivotZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[card.w + 0.04, card.depth + 0.02]} />
        <meshBasicMaterial color="#030303" />
      </mesh>

      <group position={[0, base.h - slot, pivotZ]} rotation={[-tilt, 0, 0]}>
        <mesh geometry={geo.card} position={[0, card.h / 2, 0]}>
          <meshPhysicalMaterial
            color="#0d0d0d"
            roughness={0.18}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.08}
            ior={1.49}
            specularIntensity={0.6}
          />
        </mesh>
        <mesh geometry={geo.cardFace} position={[0, card.h / 2, card.depth / 2 + 0.0008]}>
          <meshPhysicalMaterial map={artwork} roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} />
        </mesh>
      </group>
    </group>
  );
}
