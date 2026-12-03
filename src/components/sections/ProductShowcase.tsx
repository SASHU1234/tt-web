"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { findProduct, products, type ProductId } from "@/config/site";
import { ProductViewer } from "@/components/product/ProductViewer";
import { track } from "@/lib/analytics";

export function ProductShowcase() {
  const [variant, setVariant] = useState<ProductId>("nfc");
  const product = findProduct(variant)!;

  return (
    <section id="products" aria-labelledby="products-title" className="bg-paper py-section text-ink">
      <div className="page">
        <h2 id="products-title" className="max-w-3xl text-title font-semibold">
          Two stands. Same one-tap review.
        </h2>
        <p className="mt-5 max-w-xl text-lead text-ink-muted">
          Choose NFC Only for reviews, or add a QR code that takes guests to your ordering page.
        </p>

        <div className="mt-14 grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-20">
          <ProductViewer variant={variant} />

          <div>
            <fieldset>
              <legend className="sr-only">Choose a stand</legend>
              <div className="inline-grid grid-cols-2 rounded-md border border-ink-line p-1">
                {products.map((p) => (
                  <label
                    key={p.id}
                    className="cursor-pointer rounded-[5px] px-4 py-2.5 text-sm font-medium text-ink-muted transition-colors duration-200 hover:text-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-accent"
                  >
                    <input
                      type="radio"
                      name="showcase-variant"
                      value={p.id}
                      checked={variant === p.id}
                      onChange={() => {
                        setVariant(p.id);
                        track("select_product", { product: p.id, source: "showcase" });
                      }}
                      className="sr-only"
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <div aria-live="polite">
              <h3 className="mt-10 text-[clamp(2.5rem,1.8rem+2.6vw,4.5rem)] font-semibold leading-none tracking-tight">
                {product.name}
              </h3>
              <p className="mt-4 text-xl">{product.tagline}</p>
            </div>
            <p className="mt-4 max-w-md text-ink-muted">{product.summary}</p>

            <ul className="mt-8 space-y-3 border-t border-ink-line pt-8">
              {product.features.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            {variant === "nfc-qr" && (
              <p className="mt-6 max-w-md text-sm text-ink-muted">
                The QR shown is sample artwork. Your stand&rsquo;s code is printed from the ordering link you give us.
              </p>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a href="/#quote" data-quote={product.id} data-quote-source="showcase" className="btn-ink">
                Request pricing
              </a>
              <Link href={`/products/${product.id}`} className="text-sm font-medium underline underline-offset-4 hover:text-ink-muted">
                {product.name} details
              </Link>
            </div>
            <p className="mt-4 text-sm text-ink-muted">Pricing is quoted per order, on WhatsApp or by email.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
