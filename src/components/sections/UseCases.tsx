const cases = [
  { name: "Restaurants", where: "On the table or at the bill counter, while the meal is fresh in mind." },
  { name: "Cafés", where: "Next to the till, where customers wait for their order." },
  { name: "Retail stores", where: "At checkout, after the purchase is done." },
  { name: "Salons", where: "At the front desk, as clients settle up." },
  { name: "Hotels", where: "At reception or in the room, during the stay." },
  { name: "Clinics", where: "At the front desk, on the way out." },
  { name: "Showrooms", where: "Beside the product on display, or at the sales desk." },
  { name: "Service businesses", where: "Carried on a card, handed over when the job is done." },
];

export function UseCases() {
  return (
    <section id="businesses" aria-labelledby="businesses-title" className="bg-bg-2 py-section">
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
        <div>
          <h2 id="businesses-title" className="text-title font-semibold">
            Wherever customers finish their visit.
          </h2>
          <p className="mt-6 max-w-md text-lead text-fg-muted">
            Most happy customers mean to leave a review and forget. A stand where the visit ends
            removes the searching — no typing your name into Maps, no hunting for the right listing.
          </p>
        </div>
        <dl className="grid sm:grid-cols-2">
          {cases.map((c) => (
            <div key={c.name} className="border-t border-line py-6 sm:pr-8">
              <dt className="text-lg font-medium">{c.name}</dt>
              <dd className="mt-1.5 text-fg-muted">{c.where}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
