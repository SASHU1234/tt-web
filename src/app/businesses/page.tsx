import Link from "next/link";
import { site } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { BulkOrders } from "@/components/sections/BulkOrders";
import { PageJsonLd } from "@/components/layout/JsonLd";

const title = "Google review stands for restaurants, retail, salons and hotels";
const description =
  "Where an NFC review stand fits in restaurants, cafés, retail stores, salons, hotels, clinics and showrooms — which stand to choose, where to place it, and ordering for several locations.";

export const metadata = pageMetadata({ title, description, path: "/businesses" });

// Placement guidance follows from what each stand does; no outcome or growth claims.
const industries = [
  {
    id: "restaurants",
    name: "Restaurants and cafés",
    stand: "NFC + QR",
    href: "/products/nfc-qr",
    text: "On tables, the QR code opens your menu or ordering page while the NFC tag opens your review page — one stand, separate links. At the bill counter, NFC Only is enough.",
  },
  {
    id: "retail",
    name: "Retail stores",
    stand: "NFC Only",
    href: "/products/nfc",
    text: "At the checkout counter, where the purchase is finished and the customer has their phone in hand.",
  },
  {
    id: "salons",
    name: "Salons",
    stand: "NFC Only",
    href: "/products/nfc",
    text: "At reception, as clients settle up — the moment they're most likely to remember the visit.",
  },
  {
    id: "hotels",
    name: "Hotels",
    stand: "NFC Only or NFC + QR",
    href: "/products",
    text: "NFC Only at reception for checkout reviews. NFC + QR in rooms or the restaurant if guests order from an online menu.",
  },
  {
    id: "clinics",
    name: "Clinics",
    stand: "NFC Only",
    href: "/products/nfc",
    text: "At the front desk on the way out. Patients choose whether to review; the stand only opens the page.",
  },
  {
    id: "showrooms",
    name: "Showrooms",
    stand: "NFC Only",
    href: "/products/nfc",
    text: "At the sales desk or beside the display, once the visit or purchase is complete.",
  },
];

export default function BusinessesPage() {
  return (
    <main id="main">
      <div className="bg-paper pb-section pt-32 text-ink">
        <div className="page">
          <h1 className="max-w-4xl text-title font-semibold">NFC review stands for every kind of counter</h1>
          <p className="mt-6 max-w-2xl text-lead text-ink-muted">
            The best place for a stand is wherever customers finish their visit. Here&rsquo;s which stand suits each type
            of business, and where it works best.
          </p>

          <div className="mt-16 grid gap-x-16 md:grid-cols-2">
            {industries.map((i) => (
              <section key={i.id} id={i.id} aria-labelledby={`${i.id}-title`} className="border-t border-ink-line py-8">
                <h2 id={`${i.id}-title`} className="text-2xl font-semibold tracking-tight">
                  {i.name}
                </h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Suggested:{" "}
                  <Link href={i.href} className="font-medium text-ink underline underline-offset-4">
                    {i.stand}
                  </Link>
                </p>
                <p className="mt-3 text-ink-muted">{i.text}</p>
              </section>
            ))}
          </div>

          <section aria-labelledby="fair-title" className="mt-16 max-w-2xl border-t border-ink pt-8">
            <h2 id="fair-title" className="text-2xl font-semibold tracking-tight">
              Asking for reviews the fair way
            </h2>
            <p className="mt-3 text-ink-muted">
              Offer the stand to every customer. Google&rsquo;s review policies don&rsquo;t allow paying or rewarding people
              for reviews, or asking only happy customers — the stand simply opens your review page and leaves the rating
              to them.
            </p>
          </section>
          {site.customization.offered && site.customization.options.length > 0 && (
            <section aria-labelledby="branding-title" className="mt-16 max-w-2xl border-t border-ink pt-8">
              <h2 id="branding-title" className="text-2xl font-semibold tracking-tight">
                Custom branding
              </h2>
              <p className="mt-3 text-ink-muted">Available options: {site.customization.options.join(", ")}.</p>
            </section>
          )}
        </div>
      </div>
      <BulkOrders />
      <PageJsonLd path="/businesses" name={title} description={description} />
    </main>
  );
}
