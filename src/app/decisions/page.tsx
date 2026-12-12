import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { MEMBERS } from "@/config/members";
import { OUTCOMES, STANCES, visibleViews } from "@/lib/decision";
import { getAllDecisionRecords } from "@/lib/decisions";
import { listDeals } from "@/lib/deals";
import { getCurrentMember } from "@/lib/member";

export default function DecisionsPage() {
  return (
    <div>
      <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Each deal · step 4</p>
      <h1 className="mt-1 text-3xl font-semibold">Decision log</h1>
      <p className="mt-3 max-w-2xl text-stone-600">
        Where each of us stands on each deal, and where the group landed. Record your view on the deal&apos;s page. Each of
        us invests individually through the portal.
      </p>
      <Suspense fallback={<p className="mt-6 text-stone-500">Loading…</p>}>
        <Overview />
      </Suspense>
    </div>
  );
}

async function Overview() {
  await connection(); // always read fresh from the database
  const [member, deals, records] = await Promise.all([getCurrentMember(), listDeals(), getAllDecisionRecords()]);
  if (!member) return null;
  if (!deals.length) return <p className="mt-6 text-stone-600">No deals yet. Add one on the Deals page.</p>;

  return (
    <ul className="mt-6 space-y-4">
      {deals.map(({ id, facts }) => {
        const record = records.get(id) ?? { views: [], notes: [] };
        const { mine, others, recorded } = visibleViews(record.views, member.id);
        const note = record.notes[0];
        return (
          <li key={id} className="rounded-lg border border-stone-200 bg-white p-5">
            <Link href={`/deals/${id}`} className="font-medium text-emerald-900 hover:underline">
              {facts.name}
            </Link>
            <p className="mt-2 text-sm">
              <span className="text-stone-500">Group: </span>
              {note ? OUTCOMES.find((o) => o.id === note.outcome)?.label : "Not decided"}
            </p>
            <p className="mt-1 text-sm">
              <span className="text-stone-500">Views: </span>
              {mine
                ? [mine, ...others].map((v) => `${MEMBERS.find((m) => m.id === v.memberId)?.name}: ${STANCES.find((s) => s.id === v.stance)?.label.toLowerCase()}`).join(" · ")
                : `${recorded.length} of ${MEMBERS.length} recorded. Record yours to see them.`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
