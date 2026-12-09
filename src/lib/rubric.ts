import { z } from "zod";

// The scoring rubric: how we judge each deal against our charter.
// - Hard screens: pass/fail rules that rule a deal out immediately.
// - Criteria: weighted, each with a plain description of a low/middle/high score.
// - Founder questions: things the charter cares about that a Form C can't show.
// Every item records `basis`: the line of the charter it comes from.

// Where in a Form C filing a criterion can be judged.
export const LOOK_IN = [
  "Offering terms",
  "Financial statements",
  "Use of proceeds",
  "Business description",
  "Risk factors",
  "Management and ownership",
] as const;

export const RubricSchema = z.object({
  hardScreens: z.array(z.object({ name: z.string(), rule: z.string(), basis: z.string() })).max(10),
  criteria: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        weight: z.number(),
        low: z.string(),
        mid: z.string(),
        high: z.string(),
        lookIn: z.enum(LOOK_IN),
        basis: z.string(),
      }),
    )
    .max(12),
  founderQuestions: z.array(z.object({ question: z.string(), basis: z.string() })).max(12),
});
export type Rubric = z.infer<typeof RubricSchema>;

// Hand-written for the API's strict mode; matches RubricSchema.
const str = { type: "string" };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});
export const RUBRIC_FORMAT = {
  type: "json_schema" as const,
  json_schema: {
    name: "scoring_rubric",
    strict: true as const,
    schema: obj({
      hardScreens: { type: "array", items: obj({ name: str, rule: str, basis: str }) },
      criteria: {
        type: "array",
        items: obj({
          name: str,
          description: str,
          weight: { type: "number" },
          low: str,
          mid: str,
          high: str,
          lookIn: { type: "string", enum: [...LOOK_IN] },
          basis: str,
        }),
      },
      founderQuestions: { type: "array", items: obj({ question: str, basis: str }) },
    }),
  },
};

// Whole-number weights that add up to exactly 100 (largest-remainder method).
// Negative or missing weights count as zero; if all are zero, split evenly.
export function normalizeWeights(weights: number[]): number[] {
  if (weights.length === 0) return [];
  const clean = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const total = clean.reduce((a, b) => a + b, 0);
  const shares = total > 0 ? clean.map((w) => (w / total) * 100) : clean.map(() => 100 / clean.length);
  const floors = shares.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = shares.map((s, i) => ({ i, rem: s - Math.floor(s) })).sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i]++;
    left--;
  }
  return floors;
}

// Make text comparable: ignore case, spacing and double-quote marks (a quote
// that leaves out quotation marks hasn't changed any words). Apostrophes stay,
// since "don't" and "dont" are different words.
function squash(s: string) {
  return s
    .replace(/[“”"]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const MIN_QUOTE = 8;

// True if `basis` really is a passage of the charter (ignoring case and spacing).
export function quoteIsInCharter(basis: string, charter: string): boolean {
  const q = squash(basis);
  return q.length >= MIN_QUOTE && squash(charter).includes(q);
}

export type CleanedRubric = { rubric: Rubric; warnings: string[] };

// Keeps only what is grounded in the charter, then rescales the weights.
export function cleanRubric(raw: Rubric, charter: string): CleanedRubric {
  const warnings: string[] = [];
  const keep = <T extends { basis: string }>(items: T[], label: (i: T) => string, kind: string) =>
    items.filter((item) => {
      if (quoteIsInCharter(item.basis, charter)) return true;
      warnings.push(`Removed ${kind} "${label(item)}": it doesn't point to a line of the charter.`);
      return false;
    });

  const hardScreens = keep(raw.hardScreens, (h) => h.name, "screen");
  const criteria = keep(raw.criteria, (c) => c.name, "criterion");
  const founderQuestions = keep(raw.founderQuestions, (q) => q.question, "founder question");

  const weights = normalizeWeights(criteria.map((c) => c.weight));
  return {
    rubric: { hardScreens, criteria: criteria.map((c, i) => ({ ...c, weight: weights[i] })), founderQuestions },
    warnings,
  };
}
