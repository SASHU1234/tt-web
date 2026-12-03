import { LineupStill } from "@/components/three/LineupStill";

export function FinalCta() {
  return (
    <section aria-labelledby="final-title" className="overflow-hidden bg-bg py-section">
      <div className="page grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h2 id="final-title" className="text-display font-semibold">
            Make the review one tap away.
          </h2>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="/#quote" data-quote="" data-quote-source="final-cta" className="btn-primary">
              Get a quote
            </a>
            <a href="/#compare" className="btn-ghost">
              Compare stands
            </a>
          </div>
        </div>
        <LineupStill className="aspect-[5/4] w-full" />
      </div>
    </section>
  );
}
