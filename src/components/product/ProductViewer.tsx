"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { RotateCcw, RotateCw, Undo2 } from "lucide-react";
import { findProduct, type ProductId } from "@/config/site";
import { StandIllustration } from "@/components/three/StandIllustration";
import { useNearViewport, useWebGL } from "@/components/three/capability";
import { SceneBoundary } from "@/components/three/SceneBoundary";

const ShowcaseScene = dynamic(() => import("@/components/three/ShowcaseScene"), { ssr: false });

const REST = -0.35;
const STEP = Math.PI / 4;

/**
 * Interactive 3D inspection of one stand: drag (horizontal), rotate buttons and reset.
 * Without WebGL it shows the first real product photo from config, else the illustration.
 */
export function ProductViewer({ variant, className = "" }: { variant: ProductId; className?: string }) {
  const product = findProduct(variant)!;
  const photo = product.media[0];
  const webgl = useWebGL();
  const viewer = useRef<HTMLDivElement>(null);
  // Waits for a scroll pause: this canvas is created while the user is still inside the story above.
  const near = useNearViewport(viewer, webgl, "100% 0px", true);
  const [ready, setReady] = useState(false);
  const yaw = useRef(REST);
  const invalidate = useRef<() => void>(() => {});
  const drag = useRef<{ x: number; id: number } | null>(null);

  const turn = (to: number) => {
    yaw.current = to;
    invalidate.current();
  };
  useEffect(() => {
    yaw.current = REST; // each variant starts from the same three-quarter view
    invalidate.current();
  }, [variant]);

  // Horizontal drag rotates; vertical touch movement stays native page scroll (touch-action: pan-y).
  const onDown = (e: PointerEvent) => {
    drag.current = { x: e.clientX, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    turn(yaw.current + (e.clientX - drag.current.x) * 0.012);
    drag.current.x = e.clientX;
  };
  const onUp = () => (drag.current = null);

  return (
    <div className={className}>
      <div
        ref={viewer}
        className={`relative aspect-[4/5] overflow-hidden rounded-lg lg:aspect-square ${webgl ? "cursor-grab touch-pan-y select-none bg-paper-2 active:cursor-grabbing" : "bg-ink"}`}
        onPointerDown={webgl ? onDown : undefined}
        onPointerMove={webgl ? onMove : undefined}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {webgl ? (
          <>
            <StandIllustration
              variant={variant}
              className={`absolute inset-0 size-full p-[14%] transition-opacity duration-500 ${ready ? "opacity-0" : ""}`}
            />
            {near && (
              <SceneBoundary>
                <ShowcaseScene
                  variant={variant}
                  yaw={yaw}
                  onReady={(fn) => {
                    invalidate.current = fn;
                    requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
                  }}
                />
              </SceneBoundary>
            )}
          </>
        ) : photo ? (
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
        ) : (
          <StandIllustration variant={variant} className="absolute inset-0 size-full p-10" />
        )}
      </div>

      {webgl && (
        <div className="mt-3 flex items-center justify-between gap-4">
          <p className="text-sm text-ink-muted">Drag to rotate</p>
          <div className="flex gap-1">
            <button type="button" className="icon-btn" aria-label="Rotate left" onClick={() => turn(yaw.current - STEP)}>
              <RotateCcw size={18} aria-hidden />
            </button>
            <button type="button" className="icon-btn" aria-label="Rotate right" onClick={() => turn(yaw.current + STEP)}>
              <RotateCw size={18} aria-hidden />
            </button>
            <button type="button" className="icon-btn gap-2 px-3 text-sm" onClick={() => turn(REST)}>
              <Undo2 size={16} aria-hidden /> Reset view
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
