const steps = [
  { title: "Set your review link", body: "We encode the NFC tag with your business's Google review link." },
  { title: "Place the stand", body: "Put it where customers can reach it — a counter, table or front desk." },
  { title: "Customers tap", body: "They hold an NFC-enabled phone near the stand. No app required." },
  { title: "They choose to review", body: "The review page opens. Whether and what they write is up to them." },
];

export function Setup() {
  return (
    <section id="setup" aria-labelledby="setup-title" className="bg-bg py-section">
      <div className="page">
        <h2 id="setup-title" className="max-w-3xl text-title font-semibold">
          Set up once. Works on every tap.
        </h2>

        <ol className="mt-16 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-line pb-10 pt-6">
              <span className="text-[clamp(3.5rem,2.5rem+3vw,6rem)] font-semibold leading-none tracking-tight text-fg-muted/40">
                {i + 1}
              </span>
              <h3 className="mt-8 text-xl font-medium">{s.title}</h3>
              <p className="mt-2 text-fg-muted">{s.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 grid gap-6 border-t border-line pt-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:items-baseline md:gap-12">
          <h3 className="text-2xl font-medium tracking-tight">QR ordering on NFC + QR</h3>
          <p className="max-w-2xl text-fg-muted">
            The NFC + QR stand also carries a printed QR code. Customers scan it with their camera to
            open your ordering page. The QR link is set separately from the review link, so each
            does one job.
          </p>
        </div>
      </div>
    </section>
  );
}
