import Link from "next/link";
import { STRUCTURES } from "@/config/structures";
import { getLatestIdeas, listAnalyses } from "@/lib/analyses";
import { standardQuestions } from "@/lib/ideas";
import { rubricForScoring } from "@/lib/rubric-choice";
import { runIdeas } from "../actions";
import { Quotes } from "./quotes";
import { RunButton } from "./run-button";

export async function IdeasSection({ dealId, securityType }: { dealId: number; securityType: string }) {
  const [saved, runs, rubric] = await Promise.all([getLatestIdeas(dealId), listAnalyses(dealId), rubricForScoring()]);
  const ideas = saved?.content;
  const standard = standardQuestions(securityType, rubric?.content.founderQuestions ?? [], runs[0]?.content.criteria ?? []);
  const groups = [...new Set(standard.map((q) => q.from))];

  return (
    <section>
      <h2 className="mt-10 text-lg font-semibold">Other structures and founder questions</h2>
      <p className="mt-1 text-sm text-stone-600">
        Ideas to discuss, not terms anyone has offered. See{" "}
        <Link href="/charter/structures" className="underline">
          what each structure means
        </Link>
        .
      </p>
      <RunButton
        action={runIdeas}
        dealId={dealId}
        label={ideas ? "Suggest again" : "Suggest structures and questions"}
        pendingLabel="Reading the filing… (up to a minute)"
      />

      {ideas?.alternatives.map((a) => (
        <div key={a.structureId} className="mt-4 rounded-lg border border-stone-200 bg-white p-5">
          <p className="font-medium">{STRUCTURES.find((s) => s.id === a.structureId)?.name}</p>
          <p className="mt-2">{a.howItWouldWork}</p>
          <p className="mt-2">
            <span className="text-sm font-medium text-stone-500">Why it might fit: </span>
            {a.whyItMightFit}
          </p>
          <p className="mt-2">
            <span className="text-sm font-medium text-stone-500">Trade-off: </span>
            {a.tradeoff}
          </p>
          <Quotes evidence={a.evidence} />
        </div>
      ))}

      <h3 className="mt-6 font-semibold">Questions for the founder</h3>
      {ideas?.questions.map((q) => (
        <div key={q.question} className="mt-3 rounded-lg border border-stone-200 bg-white p-5">
          <p className="font-medium">{q.question}</p>
          <p className="mt-1 text-sm text-stone-600">{q.why}</p>
          <Quotes evidence={q.evidence} />
        </div>
      ))}
      {groups.map((from) => (
        <div key={from} className="mt-4">
          <p className="text-sm font-medium text-stone-500">{from}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {standard
              .filter((q) => q.from === from)
              .map((q) => (
                <li key={q.question}>{q.question}</li>
              ))}
          </ul>
        </div>
      ))}

      {ideas && (
        <p className="mt-4 text-sm text-stone-500">
          AI suggestions removed by code: {ideas.removed}. It removes any that don&apos;t quote the documents, use figures
          not found in them, or repeat the offer. It does not check whether the ideas are sensible or legal.
        </p>
      )}
    </section>
  );
}
