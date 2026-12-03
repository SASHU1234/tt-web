import Link from "next/link";
import { Check } from "lucide-react";
import { products } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { Comparison } from "@/components/sections/Comparison";
import { PageJsonLd, productNodes } from "@/components/layout/JsonLd";
import { StandIllustration } from "@/components/three/StandIllustration";

const title = "NFC Google review stands: NFC Only and NFC + QR";
const description =
  "Compare the two stands. NFC Only opens your Google review page with a tap; NFC + QR adds a printed QR code for your ordering page. Pricing is quoted per order.";

export const metadata = pageMetadata({ title, description, path: "/products" });

export default function ProductsPage() {
  return (
    <main id="main" className="bg-paper text-ink">
      <section aria-labelledby="products-h1" className="page pb-16 pt-32">
        <h1 id="products-h1" className="max-w-4xl text-title font-semibold">
          NFC Google review stands
        </h1>
        <p className="mt-6 max-w-2xl text-lead text-ink-muted">
          Two countertop stands. Both open your business&rsquo;s Google review page when a customer taps their phone —
          the NFC + QR stand also carries a printed QR code that opens your ordering page.
        </p>
      </section>

      <section aria-label="The stands" className="page grid gap-px overflow-hidden rounded-lg border border-ink-line bg-ink-line md:grid-cols-2">
        {products.map((p) => (
          <article key={p.id} aria-labelledby={`card-${p.id}`} className="flex flex-col bg-paper p-6 sm:p-10">
            <figure className="relative aspect-[5/4] overflow-hidden rounded-md bg-ink">
              <StandIllustration variant={p.id} className="absolute inset-0 size-full p-6" />
              <figcaption className="sr-only">Illustration of the {p.name} stand</figcaption>
            </figure>
            <h2 id={`card-${p.id}`} className="mt-8 text-3xl font-semibold tracking-tight">
              {p.name}
            </h2>
            <p className="mt-2 text-lg">{p.tagline}</p>
            <p className="mt-3 text-ink-muted">{p.summary}</p>
            <ul className="mt-6 space-y-2.5">
              {p.features.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-10">
              <Link href={`/products/${p.id}`} className="btn-ink">
                {p.name} details
              </Link>
              <a href="/#quote" data-quote={p.id} data-quote-source="products-page" className="text-sm font-medium underline underline-offset-4">
                Request pricing
              </a>
            </div>
          </article>
        ))}
      </section>

      <div className="pt-section">
        <Comparison />
      </div>

      <section aria-labelledby="next-title" className="page pb-section">
        <h2 id="next-title" className="text-2xl font-semibold tracking-tight">
          Before you choose
        </h2>
        <ul className="mt-4 space-y-2">
          <li>
            <Link href="/how-it-works" className="underline underline-offset-4">
              How the stands work, and which phones read them
            </Link>
          </li>
          <li>
            <Link href="/businesses" className="underline underline-offset-4">
              Which stand suits your type of business
            </Link>
          </li>
        </ul>
      </section>
      <PageJsonLd path="/products" name={title} description={description} extra={productNodes()} />
    </main>
  );
}
