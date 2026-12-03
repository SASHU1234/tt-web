import Link from "next/link";
import { Plus } from "lucide-react";
import { faqs, type Faq as FaqItem } from "@/content/faq";

/** Accordion list. Answers stay in the server-rendered HTML even while collapsed. */
export function FaqList({ items = faqs }: { items?: FaqItem[] }) {
  return (
    <div className="border-t border-ink">
      {items.map((f) => (
        <details key={f.q} className="group border-b border-ink-line">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
            {f.q}
            <Plus size={20} aria-hidden className="shrink-0 transition-transform duration-200 group-open:rotate-45" />
          </summary>
          <p className="max-w-2xl pb-6 text-ink-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Home-page FAQ: the first few questions, with a link to the full page. */
export function Faq({ limit = 5 }: { limit?: number }) {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-paper pb-section text-ink">
      <div className="page grid gap-12 border-t border-ink-line pt-section lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <h2 id="faq-title" className="text-title font-semibold">
          Questions
        </h2>
        <div>
          <FaqList items={faqs.slice(0, limit)} />
          <Link href="/faq" className="mt-6 inline-block font-medium underline underline-offset-4">
            All questions about the stands
          </Link>
        </div>
      </div>
    </section>
  );
}
