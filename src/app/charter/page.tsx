import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { MEMBERS } from "@/config/members";
import { emptyCharter } from "@/lib/charter";
import { getCharter, getLatestCharter, listCharterVersions } from "@/lib/charters";
import { agendaItems, getLatestSummary } from "@/lib/summaries";
import { CharterForm } from "./charter-form";

export default function CharterPage({ searchParams }: PageProps<"/charter">) {
  return (
    <Suspense fallback={<p className="text-stone-500">Loading…</p>}>
      <Charter searchParams={searchParams} />
    </Suspense>
  );
}

const nameOf = (id: string) => MEMBERS.find((m) => m.id === id)?.name ?? id;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });

async function Charter({ searchParams }: { searchParams: PageProps<"/charter">["searchParams"] }) {
  await connection(); // always read fresh from the database
  const { v } = await searchParams;
  const [latest, versions, summary] = await Promise.all([getLatestCharter(), listCharterVersions(), getLatestSummary()]);

  const wanted = typeof v === "string" && /^\d+$/.test(v) ? await getCharter(Number(v)) : undefined;
  const shown = wanted ?? latest;
  const initial = shown?.content ?? emptyCharter();

  // Decision boxes: the meeting agenda items, plus any decisions already recorded.
  const fromAgenda = (summary ? agendaItems(summary.result.agenda.agenda) : []).map((a) => ({ title: a.title, question: a.question, decision: "" }));
  const decisions = initial.decisions.length
    ? [
        ...initial.decisions,
        ...fromAgenda.filter((a) => !initial.decisions.some((d) => d.title === a.title)),
      ]
    : fromAgenda;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_16rem]">
      <div>
        <p className="max-w-2xl text-stone-600">
          What we decided at our meeting. The AI turns this into a scoring rubric, so be specific. Every save is a
          new version, so nothing is lost and we can revisit it any time.
        </p>
        {wanted && latest && wanted.id !== latest.id && (
          <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
            You&apos;re looking at an older version. Saving creates a new version from it.{" "}
            <Link href="/charter" className="underline">
              Back to the latest
            </Link>
          </p>
        )}
        {!summary && (
          <p className="mt-4 rounded-md bg-stone-100 px-4 py-3 text-sm text-stone-700">
            Tip: once the group summary is generated, its meeting-agenda items will show up here as decision boxes.
          </p>
        )}
        <div className="mt-6">
          <CharterForm key={wanted?.id ?? "latest"} initial={initial} decisions={decisions} />
        </div>
      </div>

      <aside>
        <h2 className="text-sm font-medium uppercase tracking-wide text-stone-500">Versions</h2>
        {versions.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">None yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {versions.map((ver, i) => (
              <li key={ver.id}>
                <Link
                  href={ver.id === latest?.id ? "/charter" : `/charter?v=${ver.id}`}
                  className={`block rounded-md border px-3 py-2 hover:border-emerald-700 ${
                    ver.id === shown?.id ? "border-emerald-700 bg-emerald-50" : "border-stone-200 bg-white"
                  }`}
                >
                  <span className="font-medium">Version {versions.length - i}</span>
                  {i === 0 && <span className="ml-2 text-xs text-emerald-800">latest</span>}
                  <span className="block text-stone-500">
                    {nameOf(ver.createdBy)} · {when(ver.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
