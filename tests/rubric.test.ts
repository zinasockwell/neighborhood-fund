import { describe, expect, it } from "vitest";
import { cleanRubric, normalizeWeights, quoteIsInCharter, type Rubric } from "@/lib/rubric";

describe("normalizeWeights", () => {
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

  it("scales to exactly 100 with whole numbers, keeping the proportions", () => {
    expect(normalizeWeights([1, 1])).toEqual([50, 50]);
    expect(normalizeWeights([42, 33, 25])).toEqual([42, 33, 25]);
    expect(normalizeWeights([3, 1])).toEqual([75, 25]);
  });

  it("always adds up to 100, however awkward the input", () => {
    const rng = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (let n = 1; n <= 12; n++) {
      for (let trial = 0; trial < 40; trial++) {
        const w = Array.from({ length: n }, () => Math.round(rng() * 1000) / 7);
        expect(sum(normalizeWeights(w)), JSON.stringify(w)).toBe(100);
      }
    }
    expect(sum(normalizeWeights([1, 1, 1]))).toBe(100);
  });

  it("treats negative, missing or non-numeric weights as zero", () => {
    expect(normalizeWeights([-5, 10, NaN, Infinity])).toEqual([0, 100, 0, 0]);
  });

  it("splits evenly when every weight is zero, and handles an empty list", () => {
    expect(normalizeWeights([0, 0, 0, 0])).toEqual([25, 25, 25, 25]);
    expect(normalizeWeights([])).toEqual([]);
  });
});

const CHARTER = `GROUND RULES
Business must be within walking distance of our “neighborhood”.   No alcohol, cannabis or national chains.

RISK TOLERANCE
We can accept losing the whole amount on any one deal.`;

describe("quoteIsInCharter", () => {
  it("accepts a real passage, ignoring case, spacing and curly quotes", () => {
    expect(quoteIsInCharter("No alcohol, cannabis or national chains.", CHARTER)).toBe(true);
    expect(quoteIsInCharter("NO ALCOHOL,   CANNABIS or national chains", CHARTER)).toBe(true);
    expect(quoteIsInCharter('within walking distance of our "neighborhood"', CHARTER)).toBe(true);
    expect(quoteIsInCharter("“We can accept losing the whole amount”", CHARTER)).toBe(true);
    expect(quoteIsInCharter("within walking distance of our neighborhood", CHARTER)).toBe(true); // quote marks left out
  });

  it("rejects text that isn't in the charter, or is paraphrased", () => {
    expect(quoteIsInCharter("We love high-growth tech startups", CHARTER)).toBe(false);
    expect(quoteIsInCharter("We accept losing the whole amount of any deal", CHARTER)).toBe(false);
    expect(quoteIsInCharter("We can accept losing the whole amount on any one deal today", CHARTER)).toBe(false); // extra words
  });

  it("rejects quotes too short to prove anything", () => {
    expect(quoteIsInCharter("No", CHARTER)).toBe(false);
    expect(quoteIsInCharter("", CHARTER)).toBe(false);
  });
});

const item = (name: string, weight: number, basis: string) => ({
  name, description: "d", weight, low: "l", mid: "m", high: "h", lookIn: "Financial statements" as const, basis,
});

describe("cleanRubric", () => {
  const raw: Rubric = {
    hardScreens: [
      { name: "Chains", rule: "No chains", basis: "No alcohol, cannabis or national chains." },
      { name: "Invented", rule: "Must be vegan", basis: "We only back vegan businesses" },
    ],
    criteria: [
      item("Risk", 60, "We can accept losing the whole amount on any one deal."),
      item("Made up", 30, "Growth above all else"),
      item("Local", 10, "within walking distance of our neighborhood"),
    ],
    founderQuestions: [
      { question: "Who covers losses?", basis: "We can accept losing the whole amount" },
      { question: "Fabricated?", basis: "Not in the charter at all" },
    ],
  };

  it("keeps grounded items, drops the rest, and says what was removed", () => {
    const { rubric, warnings } = cleanRubric(raw, CHARTER);
    expect(rubric.hardScreens.map((h) => h.name)).toEqual(["Chains"]);
    expect(rubric.criteria.map((c) => c.name)).toEqual(["Risk", "Local"]);
    expect(rubric.founderQuestions.map((q) => q.question)).toEqual(["Who covers losses?"]);
    expect(warnings).toHaveLength(3);
    expect(warnings.join(" ")).toMatch(/Invented/);
    expect(warnings.join(" ")).toMatch(/Made up/);
  });

  it("rescales the surviving weights to 100", () => {
    const { rubric } = cleanRubric(raw, CHARTER);
    expect(rubric.criteria.map((c) => c.weight)).toEqual([86, 14]);
    expect(rubric.criteria.reduce((a, c) => a + c.weight, 0)).toBe(100);
  });

  it("returns nothing when nothing is grounded", () => {
    const { rubric, warnings } = cleanRubric(raw, "A charter about something else entirely, with no overlap.");
    expect(rubric).toEqual({ hardScreens: [], criteria: [], founderQuestions: [] });
    expect(warnings).toHaveLength(7);
  });
});
