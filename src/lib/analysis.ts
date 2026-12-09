import { createHash } from "node:crypto";
import { QUESTIONS, type Question } from "@/config/questions";
import type { Answers, MultiAnswer } from "@/lib/answers";

// Compares members' answers. All counting happens here in plain code (exact and
// testable). Each finding has two views of the same answers:
//  - `summary`: a words-only sentence (no counts, no names). This is the ONLY
//    view the AI sees.
//  - `tally`: which answers were chosen and how many people chose each. This is
//    for the group's own page and is never sent to the AI.
// Nothing here says WHO answered what.

export type Agreement = "unanimous" | "mostly_aligned" | "split" | "not_enough_answers";

export type Finding = {
  questionId: string;
  prompt: string;
  agreement: Agreement;
  // For ordered questions: are answers close together or far apart?
  spread?: "close" | "wide";
  // A plain-language sentence with no counts. This is what the AI is given.
  summary: string;
  // The answers that were chosen, with how many members chose each. Absent on
  // summaries saved before tallies existed.
  tally?: Tally;
};

export type Tally = {
  // What is being counted, e.g. "Ranked first" for the goals question.
  label?: string;
  answered: number;
  options: { option: string; count: number }[];
};

export type Analysis = {
  memberCount: number;
  findings: Finding[];
  // Questions nobody gave a real answer to.
  unaddressed: string[];
  // True when the group ranges from complete beginners to experienced investors.
  experienceGap: boolean;
  // Free-text answers, shuffled, with no link to who wrote them.
  snippets: string[];
};

type Rng = () => number;

export function analyze(
  allAnswers: Answers[],
  opts: { rng?: Rng } = {},
): Analysis {
  const rng = opts.rng ?? Math.random;
  const findings: Finding[] = [];
  const unaddressed: string[] = [];
  const snippets: string[] = [];
  let experienceGap = false;

  for (const q of QUESTIONS) {
    const answers = allAnswers.map((a) => a[q.id]).filter((v) => v !== undefined);

    switch (q.type) {
      case "rank": {
        const orders = answers.filter(Array.isArray) as string[][];
        findings.push(describeRank(q, orders));
        break;
      }
      case "single": {
        const values = answers.filter((v): v is string => typeof v === "string" && v !== "");
        const finding = describeSingle(q, values);
        findings.push(finding);
        if (q.id === "experience" && values.length >= 2) {
          const idx = values.map((v) => q.options.indexOf(v));
          // "None" through "Active investor" or more: a real gap in experience.
          experienceGap = Math.max(...idx) - Math.min(...idx) >= 2;
        }
        break;
      }
      case "multi": {
        const multis = answers as MultiAnswer[];
        const finding = describeMulti(q, multis);
        if (finding) findings.push(finding);
        else unaddressed.push(q.prompt);
        for (const m of multis) if (m.other?.trim()) snippets.push(m.other.trim());
        break;
      }
      case "text": {
        for (const v of answers) if (typeof v === "string" && v.trim()) snippets.push(v.trim());
        break;
      }
    }
  }

  return {
    memberCount: allAnswers.length,
    findings,
    unaddressed,
    experienceGap,
    snippets: shuffle(snippets, rng),
  };
}

// ---------------------------------------------------------------------------

// How much of the group chose the most popular option.
function agreementOf(values: string[]): { agreement: Agreement; leading: string[]; top: string } {
  if (values.length < 2) return { agreement: "not_enough_answers", leading: [], top: values[0] ?? "" };
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const max = Math.max(...counts.values());
  const leading = [...counts].filter(([, n]) => n === max).map(([v]) => v);
  const share = max / values.length;
  const agreement: Agreement = share === 1 ? "unanimous" : share >= 0.75 ? "mostly_aligned" : "split";
  return { agreement, leading, top: leading[0] };
}

// Chosen answers with how many members chose each (unchosen ones are left out).
// Ordered questions keep the question's own order (e.g. shortest to longest);
// otherwise the most-chosen comes first.
function tallyOf(values: string[], optionOrder: string[], keepOrder: boolean, label?: string): Tally {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const options = optionOrder
    .filter((o) => counts.has(o))
    .map((option) => ({ option, count: counts.get(option)! }));
  if (!keepOrder) options.sort((a, b) => b.count - a.count); // stable: ties keep question order
  return { label, answered: values.length, options };
}

function quoted(items: string[]) {
  return items.map((i) => `“${i}”`).join(", ");
}

function describeSingle(q: Extract<Question, { type: "single" }>, values: string[]): Finding {
  const base = { questionId: q.id, prompt: q.prompt };
  const { agreement, top } = agreementOf(values);
  const tally = tallyOf(values, q.options, Boolean(q.ordered));
  if (agreement === "not_enough_answers") {
    return { ...base, agreement, summary: "Not enough answers yet to compare.", tally };
  }

  const chosen = q.options.filter((o) => values.includes(o)); // in the question's own order
  let spread: Finding["spread"];
  if (q.ordered) {
    const idx = chosen.map((o) => q.options.indexOf(o));
    spread = Math.max(...idx) - Math.min(...idx) >= 2 ? "wide" : "close";
  }

  // Money questions never name options, so nobody's budget is exposed.
  if (q.sensitive) {
    const summary =
      agreement === "unanimous"
        ? "Everyone gave the same answer."
        : spread === "wide"
          ? "Answers are far apart."
          : "Answers are close together.";
    return { ...base, agreement, spread, summary, tally };
  }

  let summary: string;
  if (agreement === "unanimous") {
    summary = `Everyone chose ${quoted([top])}.`;
  } else if (agreement === "mostly_aligned") {
    const others = chosen.filter((o) => o !== top);
    summary = `Most of the group chose ${quoted([top])}; others chose ${quoted(others)}.`;
  } else if (q.ordered) {
    summary = `The group is split, from ${quoted([chosen[0]])} to ${quoted([chosen[chosen.length - 1]])}.`;
  } else {
    summary = `The group is split between ${quoted(chosen)}.`;
  }
  return { ...base, agreement, spread, summary, tally };
}

function describeRank(q: Extract<Question, { type: "rank" }>, orders: string[][]): Finding {
  const base = { questionId: q.id, prompt: q.prompt };
  const firsts = orders.map((o) => o[0]);
  const lasts = orders.map((o) => o[o.length - 1]);
  const first = agreementOf(firsts);
  const last = agreementOf(lasts);
  const tally = tallyOf(firsts, q.items, false, "Ranked first");
  if (first.agreement === "not_enough_answers") {
    return { ...base, agreement: first.agreement, summary: "Not enough answers yet to compare.", tally };
  }

  const firstText =
    first.agreement === "unanimous"
      ? `Everyone ranks ${quoted([first.top])} first.`
      : first.agreement === "mostly_aligned"
        ? `Most of the group ranks ${quoted([first.top])} first; others put a different goal first.`
        : `The group is split on what comes first: ${quoted(q.items.filter((i) => firsts.includes(i)))}.`;
  const lastText =
    last.agreement === "unanimous"
      ? ` Everyone ranks ${quoted([last.top])} last.`
      : last.agreement === "mostly_aligned"
        ? ` Most of the group ranks ${quoted([last.top])} last.`
        : "";
  return { ...base, agreement: first.agreement, summary: firstText + lastText, tally };
}

function describeMulti(q: Extract<Question, { type: "multi" }>, answers: MultiAnswer[]): Finding | undefined {
  const base = { questionId: q.id, prompt: q.prompt };
  const n = answers.length;
  const all: string[] = [];
  const some: string[] = [];
  const none: string[] = [];
  for (const opt of q.options) {
    const count = answers.filter((a) => a.selected.includes(opt)).length;
    if (n > 0 && count === n) all.push(opt);
    else if (count > 0) some.push(opt);
    else none.push(opt);
  }
  // Nobody selected anything (and no write-in): nobody addressed this question.
  if (all.length === 0 && some.length === 0 && !answers.some((a) => a.other?.trim())) return undefined;

  const picked = answers.flatMap((a) => a.selected.filter((o) => q.options.includes(o)));
  const tally = tallyOf(picked, q.options, false, "Selected");
  const writeIns = answers.filter((a) => a.other?.trim()).length;
  if (writeIns) tally.options.push({ option: "Other (written in)", count: writeIns });
  tally.answered = answers.length;

  const parts: string[] = [];
  if (all.length) parts.push(`Everyone selected ${quoted(all)}.`);
  if (some.length) parts.push(`Some selected ${quoted(some)}.`);
  if (none.length) parts.push(`Nobody selected ${quoted(none)}.`);
  const agreement: Agreement =
    n < 2 ? "not_enough_answers" : some.length === 0 ? "unanimous" : all.length > 0 ? "mostly_aligned" : "split";
  return { ...base, agreement, summary: parts.join(" ") || "Only write-in answers were given.", tally };
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A short fingerprint of everyone's current answers, to tell whether a saved
// summary is out of date because someone changed an answer since.
export function answersFingerprint(byMember: Record<string, Answers>): string {
  const canonical = Object.keys(byMember)
    .sort()
    .map((id) => [id, byMember[id]] as const);
  return createHash("sha256").update(JSON.stringify(canonical, sortedReplacer)).digest("hex").slice(0, 16);
}

function sortedReplacer(_key: string, value: unknown) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)));
  }
  return value;
}
