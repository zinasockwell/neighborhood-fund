import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDeal, getDocuments } from "@/lib/deals";
import { money, thingsToCheck, totalDebt, type FormC, type Years } from "@/lib/formc";
import { UploadForm } from "../upload-form";
import { DecisionSection } from "./decision";
import { IdeasSection } from "./ideas";
import { Scores } from "./scores";

export default function DealPage({ params }: PageProps<"/deals/[id]">) {
  return (
    <div>
      <Link href="/deals" className="text-sm text-emerald-800 hover:underline">
        ← All deals
      </Link>
      <Suspense fallback={<p className="mt-3 text-stone-500">Loading…</p>}>
        <Deal params={params} />
      </Suspense>
    </div>
  );
}

async function Deal({ params }: { params: PageProps<"/deals/[id]">["params"] }) {
  const { id } = await params;
  await connection(); // always read fresh from the database
  const deal = /^\d{1,12}$/.test(id) ? await getDeal(Number(id)) : undefined;
  if (!deal) notFound();
  const documents = await getDocuments(deal.id);
  const f = deal.facts;
  const checks = thingsToCheck(f);

  return (
    <div>
      <h1 className="mt-2 text-3xl font-semibold">{f.name}</h1>
      <p className="mt-1 text-stone-600">
        {f.legalForm} · {f.city}, {f.state} · filed on Form {f.filingType}
      </p>

      <h2 className="mt-8 text-lg font-semibold">The offering</h2>
      <Offering f={f} />

      <h2 className="mt-8 text-lg font-semibold">Financials the company reported</h2>
      <Financials f={f} />
      <p className="mt-2 text-sm text-stone-500">
        Read directly from the cover file by code, without AI. Whether they were audited or reviewed is in the documents.
      </p>

      {checks.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold">Worth a second look</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </>
      )}

      <Scores dealId={deal.id} pagesTotal={documents.reduce((n, d) => n + d.pages.length, 0)} />

      <IdeasSection dealId={deal.id} securityType={f.securityType} />

      <DecisionSection dealId={deal.id} />

      <h2 className="mt-10 text-lg font-semibold">Documents</h2>
      {documents.length === 0 && <p className="mt-3 text-stone-600">No PDFs added yet.</p>}
      {documents.map((d) => {
        const scanned = d.pages.filter((p) => p.method === "ocr").length;
        return (
          <details key={d.name} className="mt-3 rounded-lg border border-stone-200 bg-white px-5 py-3">
            <summary className="cursor-pointer font-medium">
              {d.name}
              <span className="ml-2 text-sm font-normal text-stone-600">
                {d.pages.length} pages{scanned > 0 && `, ${scanned} read from images`}
              </span>
            </summary>
            {scanned > 0 && (
              <p className="mt-3 text-sm text-amber-800">
                Text read from images can contain mistakes. Check any number that matters against the PDF.
              </p>
            )}
            {d.pages.map((p, i) => (
              <div key={i} className="mt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Page {i + 1}</p>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-sm">{p.text || "(no words found)"}</pre>
              </div>
            ))}
          </details>
        );
      })}

      <h2 className="mt-10 mb-3 text-lg font-semibold">Add PDFs</h2>
      <UploadForm dealId={deal.id} />
    </div>
  );
}

function Offering({ f }: { f: FormC }) {
  const rows: [string, string][] = [
    ["What investors get", f.securityType],
    ["Target", money(f.targetAmount)],
    ["Maximum", money(f.maximumAmount)],
    ["Deadline", f.deadline || "Not reported"],
    ["Funding portal", f.portal],
    ["Portal's fee", f.portalFee || "Not reported"],
    ["Employees", f.employees === null ? "Not reported" : String(f.employees)],
  ];
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[12rem_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-sm text-stone-500">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Financials({ f }: { f: FormC }) {
  const debt = totalDebt(f);
  const priorDebt =
    f.shortTermDebt.prior === null && f.longTermDebt.prior === null
      ? null
      : (f.shortTermDebt.prior ?? 0) + (f.longTermDebt.prior ?? 0);
  const rows: [string, Years][] = [
    ["Revenue", f.revenue],
    ["Cost of goods sold", f.costOfGoods],
    ["Net income", f.netIncome],
    ["Cash", f.cash],
    ["Total assets", f.totalAssets],
    ["Debt (short and long term)", { latest: debt, prior: priorDebt }],
  ];
  return (
    <table className="mt-3 w-full max-w-2xl text-sm">
      <thead>
        <tr className="border-b border-stone-300 text-left text-stone-500">
          <th className="py-2 font-medium">&nbsp;</th>
          <th className="py-2 text-right font-medium">Last fiscal year</th>
          <th className="py-2 text-right font-medium">Year before</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, y]) => (
          <tr key={label} className="border-b border-stone-200">
            <th className="py-2 text-left font-normal">{label}</th>
            <td className="py-2 text-right tabular-nums">{money(y.latest)}</td>
            <td className="py-2 text-right tabular-nums">{money(y.prior)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
