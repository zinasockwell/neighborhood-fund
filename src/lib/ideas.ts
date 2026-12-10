// Other ways a deal could be structured, and questions for the founder. This
// file holds the parts done by code: the standard questions, and checking what
// the AI suggests against the documents.
import { STRUCTURES, type Structure } from "@/config/structures";
import { checkEvidence, type CriterionResult, type Evidence, type Source } from "@/lib/score";

export type Alternative = {
  structureId: string;
  howItWouldWork: string;
  whyItMightFit: string;
  tradeoff: string;
  evidence: Evidence[];
};
export type FounderQuestion = { question: string; why: string; evidence: Evidence[] };
export type Ideas = { alternatives: Alternative[]; questions: FounderQuestion[]; removed: number };

export type RawIdeas = {
  alternatives: (Omit<Alternative, "evidence"> & { evidence: { page: number; quote: string }[] })[];
  questions: (Omit<FounderQuestion, "evidence"> & { evidence: { page: number; quote: string }[] })[];
};

// Which entry in our hand-written list matches what the filing offers.
export function offeredStructure(securityType: string): Structure | undefined {
  const rules: [RegExp, string][] = [
    [/revenue/i, "revenue_share"],
    [/\bsafe\b|simple agreement for future equity/i, "safe"],
    [/convertible/i, "convertible_note"],
    [/preferred/i, "preferred_equity"],
    [/common|membership|equity/i, "common_equity"],
    [/debt|loan|note/i, "term_loan"],
  ];
  const id = rules.find(([re]) => re.test(securityType))?.[1];
  return STRUCTURES.find((s) => s.id === id);
}

export type Standard = { question: string; from: string };

// Questions that need no AI: from our structures list, our rubric, and anything
// the documents couldn't answer when scored.
export function standardQuestions(
  securityType: string,
  rubricQuestions: { question: string }[],
  criteria: Pick<CriterionResult, "name" | "score">[],
): Standard[] {
  return [
    ...(offeredStructure(securityType)?.ask ?? []).map((question) => ({ question, from: "About this kind of deal" })),
    ...rubricQuestions.map(({ question }) => ({ question, from: "From our rubric" })),
    ...criteria
      .filter((c) => c.score === null)
      .map((c) => ({
        question: `What can you show us about ${c.name.toLowerCase()}?`,
        from: "The documents couldn't answer this",
      })),
  ];
}

// Amounts, percentages and multiples in a piece of text: "$50,000", "6.5%",
// "1.5x". Small bare numbers ("2 years") are left alone.
function figures(text: string): string[] {
  const found = text.matchAll(/(\$\s?)?(\d[\d,]*(?:\.\d+)?)(\s?(?:%|x\b|×|percent\b))?/gi);
  return [...found]
    .map((m) => ({ marked: !!m[1] || !!m[3], value: Number(m[2].replace(/,/g, "")) }))
    .filter((f) => f.marked || f.value >= 10)
    .map((f) => String(f.value));
}

const allNumbers = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));

// Keeps a suggestion only if it quotes the documents and every figure in it can
// be found there. This stops the AI from inventing terms.
export function cleanIdeas(raw: RawIdeas, shown: Source[], securityType: string): Ideas {
  const known = new Set(shown.flatMap((s) => allNumbers(s.text)));
  const offered = offeredStructure(securityType)?.id;
  let removed = 0;

  function check<T extends { evidence: { page: number; quote: string }[] }>(item: T, prose: string[]) {
    const { evidence } = checkEvidence(item.evidence, shown);
    const invented = prose.flatMap(figures).some((n) => !known.has(n));
    if (!evidence.length || invented) {
      removed++;
      return undefined;
    }
    return { ...item, evidence: evidence.slice(0, 2) };
  }

  const used = new Set<string>();
  const alternatives: Alternative[] = [];
  for (const a of raw.alternatives) {
    // "Hybrid" can build on the offered deal; anything else must be different.
    const repeat = used.has(a.structureId) || (a.structureId === offered && a.structureId !== "hybrid");
    if (repeat || !STRUCTURES.some((s) => s.id === a.structureId)) {
      removed++;
      continue;
    }
    const ok = check(a, [a.howItWouldWork, a.whyItMightFit, a.tradeoff]);
    if (ok) {
      used.add(a.structureId);
      alternatives.push(ok);
    }
  }
  const questions = raw.questions.flatMap((q) => check(q, [q.question, q.why]) ?? []);
  return { alternatives: alternatives.slice(0, 3), questions: questions.slice(0, 6), removed };
}
