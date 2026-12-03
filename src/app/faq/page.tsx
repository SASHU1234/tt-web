import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { FaqList } from "@/components/sections/Faq";
import { PageJsonLd } from "@/components/layout/JsonLd";

const title = "NFC review stand FAQ";
const description =
  "Answers about how the stands work, which phones read them, setting up your Google review link, QR ordering, branding, bulk orders and getting a quote.";

export const metadata = pageMetadata({ title, description, path: "/faq" });

// No FAQPage markup: Google stopped showing FAQ rich results (Search Central changelog, May 2026),
// and the questions are already plain, crawlable HTML.
export default function FaqPage() {
  return (
    <main id="main" className="bg-paper pb-section pt-32 text-ink">
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div>
          <h1 className="text-title font-semibold">Questions about NFC review stands</h1>
          <p className="mt-6 max-w-md text-lead text-ink-muted">
            Still unsure? <Link href="/contact" className="underline underline-offset-4">Ask us directly</Link> or read{" "}
            <Link href="/how-it-works" className="underline underline-offset-4">how the stands work</Link>.
          </p>
        </div>
        <FaqList />
      </div>
      <PageJsonLd path="/faq" name={title} description={description} />
    </main>
  );
}
