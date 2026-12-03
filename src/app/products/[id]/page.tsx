import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { findProduct, products, safeUrl, site } from "@/config/site";
import { ProductViewer } from "@/components/product/ProductViewer";
import { Gallery, Specs, Technology } from "@/components/product/ProductDetails";
import { TrackView } from "@/components/product/TrackView";
import { PageJsonLd, productNodes } from "@/components/layout/JsonLd";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/products/[id]">): Promise<Metadata> {
  const product = findProduct((await params).id);
  if (!product) return {};
  return pageMetadata({ ...product.seo, path: `/products/${product.id}` });
}

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const product = findProduct((await params).id);
  if (!product) notFound();
  const other = products.find((p) => p.id !== product.id)!;
  const demo = product.id === "nfc-qr" ? [safeUrl(site.demo.nfcUrl), safeUrl(site.demo.qrUrl)] : [safeUrl(site.demo.nfcUrl), null];

  return (
    <main id="main" className="bg-paper pb-section pt-28 text-ink">
      <TrackView product={product.id} />
      <div className="page">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
          <ol className="flex flex-wrap gap-2">
            <li>
              <Link href="/" className="hover:text-ink">
                Home
              </Link>{" "}
              /
            </li>
            <li>
              <Link href="/products" className="hover:text-ink">
                Products
              </Link>{" "}
              /
            </li>
            <li aria-current="page" className="text-ink">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
          <ProductViewer variant={product.id} />
          <div>
            <h1 className="text-[clamp(2.5rem,1.8rem+3vw,5rem)] font-semibold leading-none tracking-tight">
              {product.name} stand
            </h1>
            <p className="mt-4 text-xl">{product.tagline}</p>
            <p className="mt-4 max-w-md text-lead text-ink-muted">{product.summary}</p>
            <ul className="mt-8 space-y-3 border-t border-ink-line pt-8">
              {product.features.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-md text-ink-muted">
              <span className="font-medium text-ink">Best for:</span> {product.idealFor}
            </p>
            {product.id === "nfc-qr" && (
              <p className="mt-4 max-w-md text-sm text-ink-muted">
                The QR shown is sample artwork. Your stand&rsquo;s code is printed from the ordering link you give us.
              </p>
            )}
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a href="/#quote" data-quote={product.id} data-quote-source="product-page" className="btn-ink">
                Get a quote for {product.name}
              </a>
              <Link href={`/products/${other.id}`} className="text-sm font-medium underline underline-offset-4">
                See {other.name}
              </Link>
            </div>
            <p className="mt-4 text-sm text-ink-muted">Pricing is quoted per order, on WhatsApp or by email.</p>
            {(demo[0] || demo[1]) && (
              <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {demo[0] && (
                  <a href={demo[0]} className="underline underline-offset-4" rel="noopener">
                    Open the demo review page
                  </a>
                )}
                {demo[1] && (
                  <a href={demo[1]} className="underline underline-offset-4" rel="noopener">
                    Open the demo ordering page
                  </a>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="mt-section grid gap-16 lg:grid-cols-2 lg:gap-20">
          <Specs product={product} />
          <Technology product={product} />
          <section aria-labelledby="compat-title">
            <h2 id="compat-title" className="text-2xl font-semibold tracking-tight">
              Phone compatibility
            </h2>
            <p className="mt-4 max-w-md text-ink-muted">
              iPhone XS and later, and Android phones with NFC switched on, read the tag.{" "}
              <Link href="/how-it-works#compat-title" className="underline underline-offset-4">
                Full compatibility guide
              </Link>
            </p>
          </section>
          <section aria-labelledby="compare-link-title">
            <h2 id="compare-link-title" className="text-2xl font-semibold tracking-tight">
              Not sure which stand?
            </h2>
            <p className="mt-4 max-w-md text-ink-muted">
              NFC Only collects reviews. NFC + QR also sends guests to your ordering page from the same stand.
            </p>
            <Link href="/products" className="mt-6 inline-block font-medium underline underline-offset-4">
              Compare both stands
            </Link>
          </section>
        </div>
        <div className="mt-16">
          <Gallery product={product} />
        </div>
      </div>
      <PageJsonLd
        path={`/products/${product.id}`}
        name={product.seo.title}
        description={product.seo.description}
        extra={productNodes(product.id)}
      />
    </main>
  );
}
