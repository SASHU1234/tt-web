const include = [
  "How many stands, and which type, for each location",
  "The cities you need them delivered to",
  "Whether each location has its own Google review link",
  "Your timeline",
];

export function BulkOrders() {
  return (
    <section id="bulk" aria-labelledby="bulk-title" className="bg-bg-2 py-section">
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div>
          <h2 id="bulk-title" className="text-title font-semibold">
            Ordering for several locations?
          </h2>
          <p className="mt-6 max-w-md text-lead text-fg-muted">
            Chains, franchises and agencies can ask for one quotation covering every outlet. Each stand is encoded
            with the review link for its own location.
          </p>
          <a href="/#quote" data-quote="" data-quote-qty="custom" data-quote-source="bulk" className="btn-primary mt-9">
            Discuss bulk orders
          </a>
        </div>
        <div>
          <h3 className="text-lg font-medium">Useful to include</h3>
          <ul className="mt-4 border-t border-line">
            {include.map((i) => (
              <li key={i} className="border-b border-line py-4 text-fg-muted">
                {i}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
