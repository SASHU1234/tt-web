import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <main id="main" className="bg-paper pb-section pt-32 text-ink">
      <div className="page">
        <h1 className="text-title font-semibold">Page not found</h1>
        <p className="mt-6 max-w-xl text-lead text-ink-muted">That page doesn&rsquo;t exist. Try one of these instead:</p>
        <ul className="mt-8 space-y-2">
          <li>
            <Link href="/" className="underline underline-offset-4">Home</Link>
          </li>
          <li>
            <Link href="/products" className="underline underline-offset-4">NFC review stands</Link>
          </li>
          <li>
            <Link href="/contact" className="underline underline-offset-4">Contact and quotes</Link>
          </li>
        </ul>
      </div>
    </main>
  );
}
