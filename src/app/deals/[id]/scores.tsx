import Link from "next/link";
import { MEMBERS } from "@/config/members";
import { listAnalyses } from "@/lib/analyses";
import { rubricForScoring } from "@/lib/rubric-choice";
import { total, type Evidence } from "@/lib/score";
import { ScoreButton } from "./score-button";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });

const VERDICT = { passes: "Passes", fails: "Fails", unclear: "Unclear" };

export async function Scores({ dealId, pagesTotal }: { dealId: number; pagesTotal: number }) {
  const [runs, rubric] = await Promise.all([listAnalyses(dealId), rubricForScoring()]);
  const latest = runs[0];
  const a = latest?.content;
  const summary = a && total(a.criteria);

  return (
    <section>
      <h2 className="mt-10 text-lg font-semibold">Scores</h2>
      {!rubric && (
        <p className="mt-2 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Using a placeholder rubric that the group has not agreed to.{" "}
          <Link href="/charter/rubric" className="underline">
            Draft ours from the charter
          </Link>
          .
        </p>
      )}
      {rubric && !rubric.isActive && (
        <p className="mt-2 text-sm text-amber-800">No rubric is active yet, so the newest draft is used.</p>
      )}
      <ScoreButton dealId={dealId} again={!!latest} />

      {a && summary && (
        <div className="mt-5">
          <p className="text-sm text-stone-500">
            Scored {when(latest.createdAt)} by {MEMBERS.find((m) => m.id === latest.createdBy)?.name ?? latest.createdBy}
            {a.rubricId === null ? " with the placeholder rubric" : ` with rubric version ${a.rubricId}`}
            {runs.length > 1 && ` · ${runs.length} runs saved`}
          </p>
          {(a.rubricId ?? null) !== (rubric?.id ?? null) && (
            <p className="mt-1 text-sm text-amber-800">The rubric has changed since. Score again to use it.</p>
          )}
          {a.pagesTotal !== pagesTotal && (
            <p className="mt-1 text-sm text-amber-800">Documents have changed since. Score again to include them.</p>
          )}

          {a.screens.map((s) => (
            <div key={s.name} className="mt-4 rounded-lg border border-stone-200 bg-white p-5">
              <p className="font-medium">
                Must-have: {s.name} <span className="ml-2">{VERDICT[s.verdict]}</span>
              </p>
              <p className="mt-1 text-sm text-stone-500">{s.rule}</p>
              <p className="mt-2">{s.reason}</p>
              <Quotes evidence={s.evidence} />
            </div>
          ))}

          <p className="mt-6 text-lg font-semibold">
            {summary.score === null ? "No overall score" : `Overall ${summary.score.toFixed(1)} out of 5`}
            <span className="ml-2 text-sm font-normal text-stone-600">
              covering {summary.coverage}% of the rubric&apos;s weight
            </span>
          </p>
          {a.criteria.map((c) => (
            <div key={c.name} className="mt-3 rounded-lg border border-stone-200 bg-white p-5">
              <p className="flex flex-wrap justify-between gap-2 font-medium">
                <span>
                  {c.name} <span className="text-sm font-normal text-stone-500">weight {c.weight}</span>
                </span>
                <span>{c.score === null ? "Not scored" : `${c.score} / 5`}</span>
              </p>
              <p className="mt-2">{c.reason}</p>
              <Quotes evidence={c.evidence} />
            </div>
          ))}

          <p className="mt-4 text-sm text-stone-500">
            Code checked that each quote appears on the page shown{a.droppedQuotes > 0 && `, and removed ${a.droppedQuotes} that didn't`}.
            It did not check the AI&apos;s reasoning or scores, or whether text read from an image was read correctly.
            This is not investment advice.
          </p>
        </div>
      )}
    </section>
  );
}

function Quotes({ evidence }: { evidence: Evidence[] }) {
  return evidence.map((e, i) => (
    <blockquote key={i} className="mt-3 border-l-2 border-emerald-700 pl-3 text-sm text-stone-700">
      “{e.quote}”
      <span className="ml-2 text-stone-500">
        {e.doc === "Cover form" ? e.doc : `${e.doc}, page ${e.page}`}
      </span>
    </blockquote>
  ));
}
