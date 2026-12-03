import Link from "next/link";
import { products, safeUrl, site } from "@/config/site";
import { contactChannels, whatsappUrl } from "@/lib/quote";

export function SiteFooter() {
  const { whatsapp, email } = contactChannels();
  // Only https links or same-site paths; "//host" (protocol-relative) is an off-site link and is rejected.
  const external = [...site.social, ...site.legal].filter((l) => safeUrl(l.href) || /^\/(?!\/)/.test(l.href));

  return (
    <footer className="border-t border-line bg-bg py-12 text-sm text-fg-muted">
      <div className="page grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="text-base font-semibold text-fg" translate="no">
            {site.brand.name}
          </p>
          <p className="mt-3 max-w-sm">{site.brand.description}</p>
        </div>

        <nav aria-label="Products">
          <p className="font-medium text-fg">Products</p>
          <ul className="mt-3 space-y-2">
            {products.map((p) => (
              <li key={p.id}>
                <Link href={`/products/${p.id}`} className="hover:text-fg">
                  {p.name} stand
                </Link>
              </li>
            ))}
            <li>
              <a href="/#compare" className="hover:text-fg">
                Compare stands
              </a>
            </li>
          </ul>
        </nav>

        <nav aria-label="Footer">
          <p className="font-medium text-fg">Site</p>
          <ul className="mt-3 space-y-2">
            {[...site.nav, { label: "Bulk orders", href: "/#bulk" }, { label: "Get a quote", href: "/#quote" }].map((l) => (
              <li key={l.href}>
                <a href={l.href} className="hover:text-fg">
                  {l.label}
                </a>
              </li>
            ))}
            {external.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="hover:text-fg">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="font-medium text-fg">Contact</p>
          {whatsapp || email ? (
            <address className="mt-3 space-y-2 not-italic">
              {whatsapp && (
                <a href={whatsappUrl(whatsapp, "Hello, I have a question about your NFC review stands.")} target="_blank" rel="noopener noreferrer" className="block hover:text-fg">
                  WhatsApp +{whatsapp}
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`} className="block hover:text-fg">
                  {email}
                </a>
              )}
            </address>
          ) : (
            <p className="mt-3">Contact details coming soon.</p>
          )}
        </div>
      </div>

      <p className="page mt-12 text-xs">
        Google is a trademark of Google LLC. {site.brand.name} is an independent business and is not affiliated with or
        endorsed by Google. Product animations are illustrative.
      </p>
    </footer>
  );
}
