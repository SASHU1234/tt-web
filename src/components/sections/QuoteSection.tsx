import { RequestQuote } from "@/components/quote/RequestQuote";

/** Inline quote form — also the no-JavaScript target of every `data-quote` link (/#quote). */
export function QuoteSection() {
  return (
    <section id="quote" aria-labelledby="quote-title" className="bg-paper py-section text-ink">
      <div className="page">
        <h2 id="quote-title" className="text-title font-semibold">
          Get a quote.
        </h2>
        <p className="mt-6 max-w-xl text-lead text-ink-muted">
          Tell us the stand, quantity and city. The message opens in WhatsApp or Gmail for you to send — we reply with
          pricing and delivery details.
        </p>
        <div className="mt-12">
          <RequestQuote source="quote-section" />
        </div>
      </div>
    </section>
  );
}
