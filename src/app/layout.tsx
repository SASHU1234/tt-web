import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { missingConfig, site } from "@/config/site";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteJsonLd } from "@/components/layout/JsonLd";
import { Ga4 } from "@/components/layout/Ga4";
import { QuoteDialog } from "@/components/quote/QuoteDialog";
import { FloatingWhatsApp } from "@/components/quote/FloatingWhatsApp";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
// Mono is only used for small labels; skip its preload so it never competes with the hero.
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });

if (process.env.NODE_ENV === "development") {
  const missing = missingConfig();
  if (missing.length)
    console.warn(`\n⚠ Missing business configuration (src/config/site.ts / .env.local):\n  - ${missing.join("\n  - ")}\n`);
}

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.brand.name} — NFC Google review stands`, template: `%s | ${site.brand.name}` },
  description: site.brand.description,
  applicationName: site.brand.name,
  ...(site.seo.googleVerification ? { verification: { google: site.seo.googleVerification } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#080808",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={site.locale.lang} className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body>
        <a href="#main" className="btn-primary fixed left-4 top-4 z-[60] -translate-y-24 focus-visible:translate-y-0">
          Skip to content
        </a>
        <SiteHeader />
        {children}
        <SiteFooter />
        <QuoteDialog />
        <FloatingWhatsApp />
        <SiteJsonLd />
        <Ga4 />
      </body>
    </html>
  );
}
