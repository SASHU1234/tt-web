import Script from "next/script";
import { site } from "@/config/site";

/**
 * Google Analytics 4 — loads only when NEXT_PUBLIC_GA4_ID is set. The bootstrap is a same-origin
 * file (/ga4-init.js), so the CSP allows no inline analytics script; only googletagmanager.com is added
 * to script-src when GA4 is configured (src/lib/security-headers.ts). Advertising signals are always
 * denied; analytics storage is denied until consent unless NEXT_PUBLIC_GA4_CONSENT_DEFAULT=granted.
 */
export function Ga4() {
  const id = site.seo.ga4Id;
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return null;
  return (
    <>
      <Script src="/ga4-init.js" data-id={id} data-consent={site.seo.ga4ConsentDefault} strategy="afterInteractive" />
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
    </>
  );
}
