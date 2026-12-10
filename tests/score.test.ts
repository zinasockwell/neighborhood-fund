import { describe, expect, it } from "vitest";
import { checkEvidence, selectPages, total, type Source } from "@/lib/score";
import { scoreDeal } from "@/lib/score-ai";
import type { Rubric } from "@/lib/rubric";

const page = (n: number, text: string): Source => ({ doc: "a.pdf", page: n, text });
const pages = [page(1, "The loan carries 6.5% interest per annum."), page(2, "Revenue was “very small”\nlast year.")];

describe("checkEvidence", () => {
  it("keeps real quotes, ignoring spacing, case and quote marks", () => {
    const out = checkEvidence([{ page: 2, quote: "revenue was very small last year" }], pages);
    expect(out).toEqual({ evidence: [{ doc: "a.pdf", page: 2, quote: "revenue was very small last year" }], dropped: 0 });
  });

  it("corrects a wrong page number", () => {
    expect(checkEvidence([{ page: 2, quote: "carries 6.5% interest" }], pages).evidence[0].page).toBe(1);
    expect(checkEvidence([{ page: 99, quote: "carries 6.5% interest" }], pages).evidence[0].page).toBe(1);
  });

  it("drops invented, altered and trivially short quotes", () => {
    const claimed = [
      { page: 1, quote: "carries 65% interest" },
      { page: 1, quote: "guaranteed returns" },
      { page: 1, quote: "loan" },
    ];
    expect(checkEvidence(claimed, pages)).toEqual({ evidence: [], dropped: 3 });
  });
});

describe("selectPages", () => {
  const filler = "lorem ipsum dolor ".repeat(50);
  const many = [page(1, "cover"), page(2, filler), page(3, `related party loan ${filler}`), page(4, filler)];

  it("sends everything when it fits", () => {
    expect(selectPages(many, "loan", 1_000_000)).toHaveLength(4);
  });

  it("otherwise keeps the cover and the most relevant pages, in order", () => {
    expect(selectPages(many, "related party loans", 1000).map((p) => p.page)).toEqual([1, 3]);
  });
});

describe("total", () => {
  it("weights only the scored criteria and says how much that covers", () => {
    const result = total([
      { weight: 60, score: 2 },
      { weight: 20, score: 4 },
      { weight: 20, score: null },
    ]);
    expect(result).toEqual({ score: 2.5, coverage: 80 });
    expect(total([{ weight: 100, score: null }])).toEqual({ score: null, coverage: 0 });
  });
});

describe("scoreDeal", () => {
  const rubric: Rubric = {
    hardScreens: [{ name: "Local", rule: "In New York City.", basis: "x" }],
    criteria: [
      { name: "Interest", description: "d", weight: 100, low: "l", mid: "m", high: "h", lookIn: "Offering terms", basis: "x" },
    ],
    founderQuestions: [],
  };
  const reply = (body: object) => ({ choices: [{ message: { content: JSON.stringify(body) } }] });
  const clientSaying = (quote: string) => ({
    chat: {
      completions: {
        create: async (req: { response_format: { json_schema: { name: string } } }) =>
          reply(
            req.response_format.json_schema.name === "screen_verdict"
              ? { evidence: [{ page: 1, quote }], reason: "r", verdict: "fails" }
              : { evidence: [{ page: 1, quote }], reason: "r", score: 9 },
          ),
      },
    },
  });
  const run = (quote: string) => scoreDeal(rubric, pages, { client: clientSaying(quote) as never, model: "m" });

  it("keeps a backed score, held to the 1 to 5 range", async () => {
    const out = await run("carries 6.5% interest");
    expect(out.criteria[0]).toMatchObject({ score: 5, weight: 100 });
    expect(out.screens[0].verdict).toBe("fails");
    expect(out.droppedQuotes).toBe(0);
  });

  it("withholds the score and verdict when no quote checks out", async () => {
    const out = await run("something the filing never said");
    expect(out.criteria[0]).toMatchObject({ score: null, evidence: [] });
    expect(out.criteria[0].reason).toMatch(/isn't counted/);
    expect(out.screens[0].verdict).toBe("unclear");
    expect(out.droppedQuotes).toBe(2);
  });
});
