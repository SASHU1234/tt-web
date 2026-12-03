import { ArrowDown } from "lucide-react";
import { ProductStage } from "@/components/three/ProductStage";

export function Hero() {
  return (
    <section id="top" className="relative isolate flex min-h-svh flex-col overflow-hidden pt-16">
      <div className="page grid flex-1 items-center gap-6 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-0">
        <div className="max-w-2xl">
          <h1 className="rise text-display font-semibold">
            One tap. A simpler way to review.
          </h1>
          <p className="rise mt-6 max-w-md text-lead text-fg-muted [--d:120ms]">
            Connect customers directly to your Google review page with a single NFC tap.
          </p>
          <div className="rise mt-9 flex flex-wrap gap-3 [--d:220ms]">
            <a href="/#quote" data-quote="" data-quote-source="hero" className="btn-primary">
              Get a quote
            </a>
            <a href="#how-it-works" className="btn-ghost">
              See how it works
            </a>
          </div>
        </div>

        <ProductStage
          variant="nfc"
          className="rise mx-auto aspect-[5/6] w-full max-w-[34rem] lg:max-w-none"
        />
      </div>

      <a
        href="#how-it-works"
        className="page mb-6 flex items-center gap-2 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowDown size={16} aria-hidden /> Scroll
      </a>
    </section>
  );
}
