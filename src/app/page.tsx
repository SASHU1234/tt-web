import { site } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { Hero } from "@/components/sections/Hero";
import { NfcStory } from "@/components/sections/NfcStory";
import { ProductShowcase } from "@/components/sections/ProductShowcase";
import { Comparison } from "@/components/sections/Comparison";
import { Setup } from "@/components/sections/Setup";
import { UseCases } from "@/components/sections/UseCases";
import { BulkOrders } from "@/components/sections/BulkOrders";
import { QuoteSection } from "@/components/sections/QuoteSection";
import { Faq } from "@/components/sections/Faq";
import { FinalCta } from "@/components/sections/FinalCta";
import { PageJsonLd, productNodes } from "@/components/layout/JsonLd";

const title = `${site.brand.name} — NFC Google review stands for businesses`;
const description =
  "Countertop stands with an NFC tag that opens your Google review page in one tap — plus an NFC + QR version that also opens your ordering page. Request a quote on WhatsApp or by email.";

export const metadata = { ...pageMetadata({ title, description, path: "/" }), title: { absolute: title } };

export default function Home() {
  return (
    <main id="main">
      <Hero />
      <NfcStory />
      <ProductShowcase />
      <Comparison />
      <Setup />
      <UseCases />
      <BulkOrders />
      <QuoteSection />
      <Faq />
      <FinalCta />
      <PageJsonLd path="/" name={title} description={description} extra={productNodes()} />
    </main>
  );
}
