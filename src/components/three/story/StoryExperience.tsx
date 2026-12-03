"use client";

import dynamic from "next/dynamic";
import { useCallback, useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { products } from "@/config/site";
import { useCinematic, useNearViewport } from "../capability";
import { SceneBoundary } from "../SceneBoundary";
import { CAPTIONS, captionOpacity } from "./timeline";
import { track } from "@/lib/analytics";

gsap.registerPlugin(ScrollTrigger, useGSAP);
const StoryCanvas = dynamic(
  () => {
    performance.mark("tt:story:chunk-start");
    return import("./StoryCanvas").then((m) => {
      performance.measure("tt:story:chunk", "tt:story:chunk-start");
      return m;
    });
  },
  { ssr: false },
);

const ANCHOR_KEY = "scroll-anchor";
type Anchor = { id: string; dy?: number; p?: number };

/** Remembers the scroll position relative to a section (progress inside the story), not in raw pixels. */
function saveAnchor() {
  const sections = [...document.querySelectorAll<HTMLElement>("main section[id]")];
  const el = sections.filter((s) => s.offsetTop <= scrollY + 1).pop();
  if (!el) return;
  const anchor: Anchor =
    el.id === "how-it-works"
      ? { id: el.id, p: (scrollY - el.offsetTop) / Math.max(1, el.offsetHeight - innerHeight) }
      : { id: el.id, dy: scrollY - el.offsetTop };
  try {
    sessionStorage.setItem(ANCHOR_KEY, JSON.stringify(anchor));
  } catch {}
}

function restoreAnchor() {
  let anchor: Anchor | null = null;
  try {
    anchor = JSON.parse(sessionStorage.getItem(ANCHOR_KEY) ?? "null");
  } catch {}
  const el = anchor && document.getElementById(anchor.id);
  if (!anchor || !el) return;
  const y = anchor.p !== undefined ? el.offsetTop + anchor.p * (el.offsetHeight - innerHeight) : el.offsetTop + (anchor.dy ?? 0);
  scrollTo({ top: y, behavior: "instant" });
}

/**
 * Scroll-driven NFC story. GSAP ScrollTrigger owns one normalised progress value;
 * the 3D scene (StoryCanvas) and these HTML captions both read it — nothing else animates them.
 * The stage is CSS-sticky (no pin reparenting), so release into the next section never jumps.
 */
function Cinematic() {
  const section = useRef<HTMLElement>(null);
  const progress = useRef({ p: 0 });
  // Renders the 3D scene now (set by StoryCanvas once its shaders are compiled).
  const render = useRef<() => void>(() => {});
  const onCanvasReady = useCallback((fn: () => void) => void (render.current = fn), []);
  const captions = useRef<(HTMLElement | null)[]>([]);
  const labels = useRef<(HTMLElement | null)[]>([]);
  // The WebGL scene is created one viewport before the section arrives, not during page load.
  const near = useNearViewport(section);

  useGSAP(
    () => {
      let demoDone = false;
      const apply = () => {
        const p = progress.current.p;
        if (!demoDone && p >= 0.84) {
          demoDone = true; // reached the review page in the demo — once per page view
          track("complete_nfc_demo", { source: "story" });
        }
        captions.current.forEach((el, i) => {
          if (!el) return;
          const o = captionOpacity(CAPTIONS[i], p);
          el.style.opacity = String(o);
          el.style.transform = `translateY(${(1 - o) * 14}px)`;
        });
        render.current();
      };
      apply();
      gsap.to(progress.current, {
        p: 1,
        ease: "none",
        onUpdate: apply,
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.6 },
      });

      // Section height is in svh and changes with the viewport; WebKit doesn't always refresh on its own.
      const ro = new ResizeObserver(() => ScrollTrigger.refresh());
      ro.observe(section.current!);
      return () => ro.disconnect();
    },
    { scope: section },
  );

  // Swapping the short static story for this tall one moves everything below it by thousands of
  // pixels, so a #hash target or a reload's restored scroll would land in the wrong place.
  // Re-apply the intended position against the final layout, and remember it on the way out.
  useLayoutEffect(() => {
    history.scrollRestoration = "manual";
    const nav = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView({ behavior: "instant" });
    else if (nav === "reload" || nav === "back_forward") restoreAnchor();
    addEventListener("pagehide", saveAnchor);
    return () => removeEventListener("pagehide", saveAnchor);
  }, []);

  return (
    <section
      id="how-it-works"
      ref={section}
      aria-labelledby="story-title"
      className="relative h-[340svh] bg-bg md:h-[540svh]"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {near && (
          // If WebGL can't start, the captions still tell the story.
          <SceneBoundary>
            <StoryCanvas progress={progress} labels={labels} onReady={onCanvasReady} />
          </SceneBoundary>
        )}

        <div className="page pointer-events-none relative h-full">
          <h2 id="story-title" className="sr-only">
            How it works
          </h2>
          <ol className="relative h-full">
            {CAPTIONS.map((c, i) => (
              <li
                key={c.text}
                ref={(el) => void (captions.current[i] = el)}
                className="absolute inset-x-0 top-24 max-w-[24rem] opacity-0 md:top-1/2 md:max-w-[26rem] md:-translate-y-1/2"
              >
                <p className="text-[clamp(2rem,1.3rem+2.6vw,3.75rem)] font-semibold leading-[1.02] tracking-tight">
                  {c.text}
                </p>
                {"note" in c && <p className="mt-4 max-w-xs text-fg-muted">{c.note}</p>}
              </li>
            ))}
          </ol>
        </div>

        {products.map((p, i) => (
          <div
            key={p.id}
            ref={(el) => void (labels.current[i] = el)}
            className="pointer-events-none absolute left-0 top-0 text-center opacity-0"
          >
            <p className="text-lg font-semibold sm:text-xl">{p.name}</p>
            <p className="text-sm text-fg-muted">{p.tagline}</p>
          </div>
        ))}

        <p className="label page absolute inset-x-0 bottom-5 text-fg-muted">
          Illustrative demonstration. NFC behaviour varies by phone.
        </p>
      </div>
    </section>
  );
}

/** Static story for SSR, reduced motion and devices without WebGL. */
export function StoryExperience({ fallback }: { fallback: ReactNode }) {
  return useCinematic() ? <Cinematic /> : fallback;
}
