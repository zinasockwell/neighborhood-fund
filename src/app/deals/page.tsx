import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { listDeals } from "@/lib/deals";
import { money } from "@/lib/formc";
import { UploadForm } from "./upload-form";

export default function DealsPage() {
  return (
    <div>
      <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Each deal · step 3</p>
      <h1 className="mt-1 text-3xl font-semibold">Deal analysis</h1>

      <h2 className="mt-8 text-lg font-semibold">Our deals</h2>
      <Suspense fallback={<p className="mt-3 text-stone-500">Loading…</p>}>
        <DealList />
      </Suspense>

      <h2 className="mt-10 text-lg font-semibold">Add a deal</h2>
      <ol className="my-3 max-w-2xl list-decimal space-y-1 pl-5 text-sm text-stone-600">
        <li>Open the Form C filing page on SEC.gov (EDGAR).</li>
        <li>
          Download <strong>primary_doc.xml</strong>: right-click it and choose to download the linked file.
        </li>
        <li>Download each PDF listed on the same page.</li>
        <li>Choose them below. Reading scanned pages can take several minutes.</li>
      </ol>
      <UploadForm />
    </div>
  );
}

async function DealList() {
  await connection(); // always read fresh from the database
  const deals = await listDeals();
  if (!deals.length) return <p className="mt-3 text-stone-600">No deals yet.</p>;
  return (
    <ul className="mt-3 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
      {deals.map(({ id, facts }) => (
        <li key={id}>
          <Link href={`/deals/${id}`} className="block px-5 py-3 hover:bg-stone-50">
            <span className="font-medium">{facts.name}</span>
            <span className="ml-2 text-sm text-stone-600">
              {facts.city}, {facts.state} · {facts.securityType} · raising {money(facts.targetAmount)} on {facts.portal}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
