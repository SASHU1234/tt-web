import { Check, Minus } from "lucide-react";
import { products, site } from "@/config/site";

const [nfc, nfcQr] = products;

// Rows for unsupplied facts are left out (one footnote) instead of repeating "To be confirmed".
const rows: { label: string; values: [React.ReactNode, React.ReactNode] }[] = [
  { label: "Tap to open review page (NFC)", values: [true, true] },
  { label: "Scan to open ordering page (QR)", values: [false, true] },
  { label: "Best for", values: [nfc.idealFor, nfcQr.idealFor] },
  ...(site.compatibility
    ? [{ label: "Verified phone compatibility", values: [site.compatibility, site.compatibility] as [string, string] }]
    : []),
  ...(site.customization.offered && site.customization.options.length
    ? [{ label: "Custom branding", values: [site.customization.options.join(", "), site.customization.options.join(", ")] as [string, string] }]
    : []),
];
const pending = [!site.compatibility && "verified phone compatibility", !site.customization.offered && "custom branding options"].filter(Boolean);

function Cell({ value }: { value: React.ReactNode }) {
  if (value === true) return <Check className="text-accent" aria-label="Included" />;
  if (value === false) return <Minus className="text-ink-muted" aria-label="Not included" />;
  return <>{value}</>;
}

export function Comparison() {
  return (
    <section id="compare" aria-labelledby="compare-title" className="bg-paper pb-section text-ink">
      <div className="page">
        <h2 id="compare-title" className="text-[clamp(1.75rem,1.2rem+2vw,3rem)] font-semibold tracking-tight">
          Compare
        </h2>
        <div className="mt-8">
          <table className="w-full table-fixed border-collapse text-left text-[0.9375rem] sm:text-base">
            <thead>
              <tr className="border-b border-ink">
                <th scope="col" className="w-[34%] py-4 font-normal text-ink-muted sm:w-1/3">
                  <span className="sr-only">Feature</span>
                </th>
                {products.map((p) => (
                  <th key={p.id} scope="col" className="py-4 pr-3 text-base font-semibold sm:pr-4 sm:text-lg">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-ink-line align-top">
                  <th scope="row" className="py-5 pr-3 font-normal text-ink-muted sm:pr-6">
                    {row.label}
                  </th>
                  {row.values.map((v, i) => (
                    <td key={i} className="py-5 pr-3 sm:pr-4">
                      <Cell value={v} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td />
                {products.map((p) => (
                  <td key={p.id} className="pt-6 pr-3 sm:pr-4">
                    <a
                      href="/#quote"
                      data-quote={p.id}
                      data-quote-source="compare"
                      aria-label={`Request pricing for ${p.name}`}
                      className="btn-ink min-h-11 px-4 text-sm"
                    >
                      Request pricing
                    </a>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        {pending.length > 0 && (
          <p className="mt-8 max-w-xl text-sm text-ink-muted">
            We&rsquo;ll list {pending.join(" and ")} here once confirmed.
          </p>
        )}
      </div>
    </section>
  );
}
