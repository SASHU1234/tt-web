import Link from "next/link";
import { findProduct } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { Setup } from "@/components/sections/Setup";
import { Compatibility, Technology } from "@/components/product/ProductDetails";
import { PageJsonLd } from "@/components/layout/JsonLd";

const title = "How NFC Google review stands work";
const description =
  "Set-up in four steps, what customers see when they tap, how NFC and QR codes work, and which phones read the tag.";

export const metadata = pageMetadata({ title, description, path: "/how-it-works" });

const customer = [
  "The customer holds their phone near the stand.",
  "The phone reads the NFC tag. iPhones show a notification to tap; many Android phones open the link straight away.",
  "Your Google review page opens in the browser or Google Maps.",
  "The customer decides whether to leave a review and what to write. Nothing is filled in for them.",
];

export default function HowItWorksPage() {
  return (
    <main id="main">
      <section aria-labelledby="hiw-h1" className="bg-bg pt-32">
        <div className="page">
          <h1 id="hiw-h1" className="max-w-4xl text-title font-semibold">
            How NFC Google review stands work
          </h1>
          <p className="mt-6 max-w-2xl text-lead text-fg-muted">
            A small NFC tag inside the stand stores your Google review link. Customers tap their phone on the stand and
            the review page opens — no app, no searching for your listing.{" "}
            <a href="/#how-it-works" className="underline underline-offset-4">
              See the animated demo
            </a>
            .
          </p>
        </div>
      </section>

      <Setup />

      <div className="bg-paper py-section text-ink">
        <div className="page grid gap-16 lg:grid-cols-2 lg:gap-20">
          <section aria-labelledby="customer-title">
            <h2 id="customer-title" className="text-2xl font-semibold tracking-tight">
              What your customer sees
            </h2>
            <ol className="mt-6 border-t border-ink">
              {customer.map((c, i) => (
                <li key={c} className="flex gap-4 border-b border-ink-line py-4">
                  <span className="font-mono text-ink-muted">{i + 1}</span>
                  <span>{c}</span>
                </li>
              ))}
            </ol>
          </section>
          <Technology product={findProduct("nfc-qr")!} />
          <Compatibility />
          <section aria-labelledby="choose-title">
            <h2 id="choose-title" className="text-2xl font-semibold tracking-tight">
              Choosing a stand
            </h2>
            <p className="mt-4 max-w-md text-ink-muted">
              Collecting reviews only? <Link href="/products/nfc" className="underline underline-offset-4">NFC Only</Link>.
              Guests also order from a menu or ordering page?{" "}
              <Link href="/products/nfc-qr" className="underline underline-offset-4">NFC + QR</Link>.
            </p>
            <a href="/#quote" data-quote="" data-quote-source="how-it-works" className="btn-ink mt-6">
              Get a quote
            </a>
          </section>
        </div>
      </div>
      <PageJsonLd path="/how-it-works" name={title} description={description} />
    </main>
  );
}
