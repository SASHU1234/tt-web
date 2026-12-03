import Image from "next/image";
import type { Product } from "@/config/site";
import { site } from "@/config/site";

/** Verified specifications from config; says so plainly when none are published yet. */
export function Specs({ product }: { product: Product }) {
  return (
    <section aria-labelledby="specs-title">
      <h2 id="specs-title" className="text-2xl font-semibold tracking-tight">
        Specifications
      </h2>
      {product.specs.length ? (
        <dl className="mt-6 border-t border-ink">
          {product.specs.map((s) => (
            <div key={s.label} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-4 border-b border-ink-line py-4">
              <dt className="text-ink-muted">{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-4 max-w-xl text-ink-muted">
          Measured dimensions, materials and finishes will be listed here once confirmed. Ask for them in your quote
          request.
        </p>
      )}
    </section>
  );
}

/** Real product photos from config. Renders nothing until photos are supplied — no stand-in imagery. */
export function Gallery({ product }: { product: Product }) {
  if (!product.media.length) return null;
  return (
    <section aria-labelledby="gallery-title">
      <h2 id="gallery-title" className="text-2xl font-semibold tracking-tight">
        Photos
      </h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {product.media.map((m, i) => (
          <li key={m.src}>
            <figure>
              <Image
                src={m.src}
                alt={m.alt}
                width={m.width}
                height={m.height}
                sizes="(min-width: 640px) 50vw, 100vw"
                preload={i === 0}
                className="h-auto w-full rounded-lg bg-paper-2"
              />
              <figcaption className="sr-only">{m.alt}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How NFC and QR work — general technology facts, not product claims. */
export function Technology({ product }: { product: Product }) {
  return (
    <section aria-labelledby="tech-title">
      <h2 id="tech-title" className="text-2xl font-semibold tracking-tight">
        How the technology works
      </h2>
      <div className="mt-6 grid gap-8 sm:grid-cols-2">
        <div>
          <h3 className="font-medium">NFC</h3>
          <p className="mt-2 text-ink-muted">
            Near-field communication works over a few centimetres. The tag in the stand has no battery: the phone&rsquo;s
            own NFC reader powers it for a moment and reads the link stored on it — here, your Google review page.
          </p>
        </div>
        {product.id === "nfc-qr" && (
          <div>
            <h3 className="font-medium">QR code</h3>
            <p className="mt-2 text-ink-muted">
              The printed QR code is read by the phone&rsquo;s camera and opens your ordering page. It is separate from
              the NFC tag, so the review link and the ordering link never mix.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Smartphone compatibility guide. Apple facts from Core NFC docs; brand-verified text replaces it when set. */
export function Compatibility() {
  return (
    <section aria-labelledby="compat-title">
      <h2 id="compat-title" className="text-2xl font-semibold tracking-tight">
        Phone compatibility
      </h2>
      {site.compatibility && <p className="mt-4 max-w-2xl">{site.compatibility}</p>}
      <dl className="mt-6 border-t border-ink">
        <div className="grid gap-2 border-b border-ink-line py-4 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
          <dt className="font-medium">iPhone</dt>
          <dd className="text-ink-muted">
            iPhone XS and later read NFC tags in the background. A notification appears; the customer taps it to open
            the link. Background reading pauses while the camera, Apple Pay Wallet or Airplane mode is in use.{" "}
            <a
              href="https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading"
              className="underline underline-offset-4"
              rel="noopener"
            >
              Apple&rsquo;s documentation
            </a>
          </dd>
        </div>
        <div className="grid gap-2 border-b border-ink-line py-4 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
          <dt className="font-medium">Android</dt>
          <dd className="text-ink-muted">
            Phones with NFC read the tag when NFC is switched on in settings and the screen is unlocked. Some open the
            link straight away; others ask first.
          </dd>
        </div>
        <div className="grid gap-2 border-b border-ink-line py-4 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
          <dt className="font-medium">Phones without NFC</dt>
          <dd className="text-ink-muted">
            Can&rsquo;t read the tag. On NFC + QR, the QR code opens the ordering page, not the review page.
          </dd>
        </div>
      </dl>
    </section>
  );
}
