import { safeUrl, site } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { contactChannels, whatsappUrl } from "@/lib/quote";
import { QuoteSection } from "@/components/sections/QuoteSection";
import { PageJsonLd } from "@/components/layout/JsonLd";

const title = "Contact and quotes";
const description = `Request a quotation for ${site.brand.name} NFC review stands on WhatsApp or by email — single stands or orders for several locations.`;

export const metadata = pageMetadata({ title, description, path: "/contact" });

export default function ContactPage() {
  const { whatsapp, email } = contactChannels();
  const gbp = safeUrl(site.googleBusinessProfile);
  return (
    <main id="main" className="bg-paper text-ink">
      <section aria-labelledby="contact-h1" className="page pt-32">
        <h1 id="contact-h1" className="text-title font-semibold">
          Contact {site.brand.name}
        </h1>
        <p className="mt-6 max-w-2xl text-lead text-ink-muted">
          Questions, quotes and bulk orders all go through WhatsApp or email. There&rsquo;s no account or checkout — you
          message us, we reply with pricing and delivery details.
        </p>
        {whatsapp || email ? (
          <address className="mt-10 grid max-w-xl gap-4 not-italic sm:grid-cols-2">
            {whatsapp && (
              <a href={whatsappUrl(whatsapp, "Hello, I have a question about your NFC review stands.")} target="_blank" rel="noopener noreferrer" className="btn bg-whatsapp text-white hover:bg-whatsapp/90">
                WhatsApp +{whatsapp}
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className="btn-ink">
                Email {email}
              </a>
            )}
          </address>
        ) : (
          <p className="mt-10 text-ink-muted">Contact details are being set up.</p>
        )}
        {(site.serviceArea || gbp) && (
          <p className="mt-6 text-ink-muted">
            {site.serviceArea && <>We serve {site.serviceArea}. </>}
            {gbp && (
              <a href={gbp} className="underline underline-offset-4" rel="noopener">
                Find us on Google
              </a>
            )}
          </p>
        )}
      </section>
      <QuoteSection />
      <PageJsonLd path="/contact" name={title} description={description} />
    </main>
  );
}
