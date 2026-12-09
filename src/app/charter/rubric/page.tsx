import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { MEMBERS } from "@/config/members";
import { getLatestCharter } from "@/lib/charters";
import { getActiveRubric, getLatestRubric, getRubric, listRubrics } from "@/lib/rubrics";
import { DraftPanel } from "./draft-panel";
import { makeActive } from "./actions";
import { RubricEditor } from "./rubric-editor";

export default function RubricPage({ searchParams }: PageProps<"/charter/rubric">) {
  return (
    <Suspense fallback={<p className="text-stone-500">Loading…</p>}>
      <Rubric searchParams={searchParams} />
    </Suspense>
  );
}

const nameOf = (id: string) => MEMBERS.find((m) => m.id === id)?.name ?? id;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });

async function Rubric({ searchParams }: { searchParams: PageProps<"/charter/rubric">["searchParams"] }) {
  await connection(); // always read fresh from the database
  const { v } = await searchParams;
  const [charter, latest, active, versions] = await Promise.all([
    getLatestCharter(),
    getLatestRubric(),
    getActiveRubric(),
    listRubrics(),
  ]);

  if (!charter) {
    return (
      <p className="rounded-md bg-stone-100 px-4 py-3 text-stone-700">
        The rubric is drafted from the charter.{" "}
        <Link href="/charter" className="font-medium text-emerald-800 underline">
          Save the charter first
        </Link>
        .
      </p>
    );
  }

  const wanted = typeof v === "string" && /^\d+$/.test(v) ? await getRubric(Number(v)) : undefined;
  const shown = wanted ?? latest;
  const outOfDate = shown && shown.charterId !== charter.id;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_16rem]">
      <div className="space-y-8">
        <p className="max-w-2xl text-stone-600">
          How we score each deal. Every item points back to a line of our charter. Draft it with the AI, then edit it
          by hand or ask the AI to revise. The <strong>active</strong> version is the one used to score deals.
        </p>

        {!shown ? (
          <DraftPanel />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium">
                Version {versions.length - versions.findIndex((x) => x.id === shown.id)}
                <span className="ml-2 text-sm font-normal text-stone-500">
                  {shown.source === "ai" ? `AI draft (${shown.model})` : "hand edit"} · {nameOf(shown.createdBy)} · {when(shown.createdAt)}
                </span>
              </span>
              {shown.isActive ? (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-900">Active</span>
              ) : (
                <form action={makeActive}>
                  <input type="hidden" name="id" value={shown.id} />
                  <button className="rounded-md border border-emerald-800 px-3 py-1 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
                    Make this the active rubric
                  </button>
                </form>
              )}
            </div>
            {shown.feedback && <p className="text-sm text-stone-600">Revised using feedback: “{shown.feedback}”</p>}
            {outOfDate && (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
                The charter has changed since this rubric was drafted. Use <strong>Regenerate</strong> to draft from the
                latest charter.
              </p>
            )}
            {active && active.id !== shown.id && (
              <p className="text-sm text-stone-500">
                Currently active: <Link className="underline" href={`/charter/rubric?v=${active.id}`}>another version</Link>.
              </p>
            )}
            <DraftPanel key={`draft-${shown.id}`} baseId={shown.id} />
            <RubricEditor key={`edit-${shown.id}`} rubric={shown.content} baseId={shown.id} />
          </>
        )}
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
                  href={ver.id === latest?.id ? "/charter/rubric" : `/charter/rubric?v=${ver.id}`}
                  className={`block rounded-md border px-3 py-2 hover:border-emerald-700 ${
                    ver.id === shown?.id ? "border-emerald-700 bg-emerald-50" : "border-stone-200 bg-white"
                  }`}
                >
                  <span className="font-medium">Version {versions.length - i}</span>
                  {ver.isActive && <span className="ml-2 text-xs text-emerald-800">active</span>}
                  <span className="block text-stone-500">
                    {ver.source === "ai" ? "AI draft" : "Hand edit"} · {nameOf(ver.createdBy)}
                  </span>
                  <span className="block text-stone-400">{when(ver.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
