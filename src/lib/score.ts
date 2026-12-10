// The exact parts of scoring, done by code: choosing which pages the AI reads,
// checking that each quote really is on the page it cites, and adding up scores.
import type { DealDocument } from "@/lib/deal-pages";
import { money, totalDebt, type FormC } from "@/lib/formc";

export type Source = { doc: string; page: number; text: string };
export type Evidence = { doc: string; page: number; quote: string };

export type ScreenResult = {
  name: string;
  rule: string;
  verdict: "passes" | "fails" | "unclear";
  reason: string;
  evidence: Evidence[];
};
export type CriterionResult = {
  name: string;
  weight: number;
  score: number | null; // 1 to 5, or null when the documents don't support one
  reason: string;
  evidence: Evidence[];
};
export type Analysis = {
  rubricId: number | null; // null = the placeholder rubric
  pagesTotal: number;
  screens: ScreenResult[];
  criteria: CriterionResult[];
  droppedQuotes: number;
};

export const COVER = "Cover form";

// The cover form as a page of its own, so facts from it can be quoted too.
function coverText(f: FormC): string {
  const year = (label: string, n: number | null) => `${label}, last fiscal year: ${money(n)}`;
  return [
    `Business: ${f.name}, ${f.legalForm}`,
    `Located in: ${f.city}, ${f.state}`,
    `Organized on: ${f.organizedOn}`,
    `Investors get: ${f.securityType}`,
    `Target offering amount: ${money(f.targetAmount)}. Maximum: ${money(f.maximumAmount)}`,
    `Employees: ${f.employees ?? "not reported"}`,
    year("Revenue", f.revenue.latest),
    year("Net income", f.netIncome.latest),
    year("Cash", f.cash.latest),
    year("Total assets", f.totalAssets.latest),
    year("Debt", totalDebt(f)),
  ].join("\n");
}

export function sourcesFor(facts: FormC, documents: DealDocument[]): Source[] {
  return [
    { doc: COVER, page: 1, text: coverText(facts) },
    ...documents.flatMap((d) => d.pages.map((p, i) => ({ doc: d.name, page: i + 1, text: p.text }))),
  ].filter((s) => s.text.trim());
}

const words = (s: string) => (s.toLowerCase().match(/[a-z]{3,}/g) ?? []).map((w) => w.replace(/s$/, ""));
const STOP = new Set(words("the and for with that this are from not has have its our how what when each who will"));

// Picks the pages most likely to answer a question (BM25 keyword ranking),
// up to a size budget, and returns them in their original order.
export function selectPages(sources: Source[], query: string, budget = 36_000): Source[] {
  if (sources.reduce((n, s) => n + s.text.length, 0) <= budget) return sources;
  const terms = [...new Set(words(query))].filter((w) => !STOP.has(w));
  const docs = sources.map((s) => words(s.text));
  const average = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
  const idf = new Map(
    terms.map((t) => {
      const found = docs.filter((d) => d.includes(t)).length;
      return [t, Math.log(1 + (docs.length - found + 0.5) / (found + 0.5))];
    }),
  );
  const ranked = docs
    .map((d, i) => {
      let score = 0;
      for (const t of terms) {
        const count = d.filter((w) => w === t).length;
        score += (idf.get(t)! * (count * 2.2)) / (count + 1.2 * (0.25 + (0.75 * d.length) / average));
      }
      return { i, score };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i);

  const chosen = new Set<number>([0]); // the cover form is always included
  let used = sources[0].text.length;
  for (const { i } of ranked) {
    if (!chosen.has(i) && used + sources[i].text.length <= budget) {
      chosen.add(i);
      used += sources[i].text.length;
    }
  }
  return sources.filter((_, i) => chosen.has(i));
}

// Ignore case, spacing and quote-mark style. Digits and punctuation are kept:
// "6.5%" must not match "65%".
const squash = (s: string) =>
  s.replace(/[“”"]/g, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

// Keeps only quotes that are really in the documents. If the words are there but
// on a different page than the AI said, the page number is corrected.
export function checkEvidence(
  claimed: { page: number; quote: string }[],
  shown: Source[], // the AI refers to these by position, starting at 1
): { evidence: Evidence[]; dropped: number } {
  const evidence: Evidence[] = [];
  let dropped = 0;
  for (const c of claimed) {
    const q = squash(c.quote);
    const has = (s?: Source) => !!s && squash(s.text).includes(q);
    const cited = shown[c.page - 1];
    const source = q.length < 8 ? undefined : has(cited) ? cited : shown.find(has);
    if (!source) dropped++;
    else if (!evidence.some((e) => e.doc === source.doc && e.page === source.page && squash(e.quote) === q)) {
      evidence.push({ doc: source.doc, page: source.page, quote: c.quote.trim() });
    }
  }
  return { evidence, dropped };
}

// Weighted average out of 5 over the criteria that got a score, and how much of
// the rubric's weight that covers. A missing score is never counted as zero.
export function total(criteria: Pick<CriterionResult, "weight" | "score">[]) {
  const scored = criteria.filter((c) => c.score !== null);
  const covered = scored.reduce((n, c) => n + c.weight, 0);
  const all = criteria.reduce((n, c) => n + c.weight, 0);
  return {
    score: covered ? scored.reduce((n, c) => n + c.weight * c.score!, 0) / covered : null,
    coverage: all ? Math.round((covered / all) * 100) : 0,
  };
}
