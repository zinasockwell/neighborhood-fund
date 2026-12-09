import { STRUCTURES } from "@/config/structures";

export default function StructuresPage() {
  return (
    <div>
      <p className="max-w-2xl text-stone-600">
        Ways a small business might raise money from us. When we analyze a deal, we compare the structure on offer
        with these, and look for a better fit.
      </p>
      <p className="mt-3 max-w-2xl rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        This list was written by hand as a starting point. It isn&apos;t legal or financial advice: check it against
        the actual offering documents, and a securities lawyer if real money is on the line.
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {STRUCTURES.map((s) => (
          <section key={s.id} className="rounded-lg border border-stone-200 bg-white p-5">
            <h2 className="text-lg font-semibold">{s.name}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="font-medium text-stone-500">What you get</dt><dd>{s.how}</dd></div>
              <div><dt className="font-medium text-stone-500">How you&apos;re paid back</dt><dd>{s.payback}</dd></div>
              <div><dt className="font-medium text-stone-500">Best for</dt><dd>{s.bestFor}</dd></div>
              <div>
                <dt className="font-medium text-stone-500">Risks</dt>
                <dd><ul className="list-disc pl-5">{s.risks.map((r) => <li key={r}>{r}</li>)}</ul></dd>
              </div>
              <div>
                <dt className="font-medium text-stone-500">Ask the founder</dt>
                <dd><ul className="list-disc pl-5">{s.ask.map((q) => <li key={q}>{q}</li>)}</ul></dd>
              </div>
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
