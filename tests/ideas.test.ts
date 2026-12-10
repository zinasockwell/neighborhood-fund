import { describe, expect, it } from "vitest";
import { cleanIdeas, offeredStructure, standardQuestions, type RawIdeas } from "@/lib/ideas";
import { generateIdeas } from "@/lib/ideas-ai";
import type { Source } from "@/lib/score";

const pages: Source[] = [{ doc: "a.pdf", page: 1, text: "We share 16% of gross revenue. We owe $85,000 to family." }];
const evidence = [{ page: 1, quote: "16% of gross revenue" }];
const alt = (structureId: string, howItWouldWork = "A loan repaid from sales.") => ({
  structureId,
  howItWouldWork,
  whyItMightFit: "It owes $85,000 already.",
  tradeoff: "Less upside.",
  evidence,
});
const question = (q: string, quote = "owe $85,000") => ({ question: q, why: "Debt.", evidence: [{ page: 1, quote }] });
const clean = (raw: Partial<RawIdeas>) =>
  cleanIdeas({ alternatives: [], questions: [], ...raw }, pages, "Revenue Share Agreement");

describe("offeredStructure", () => {
  it("matches the filing's wording to our list", () => {
    expect(offeredStructure("Revenue Share Agreement")?.id).toBe("revenue_share");
    expect(offeredStructure("Convertible Note")?.id).toBe("convertible_note");
    expect(offeredStructure("Debt")?.id).toBe("term_loan");
    expect(offeredStructure("Tickets")).toBeUndefined();
  });
});

describe("standardQuestions", () => {
  it("combines the structure list, the rubric and unanswered criteria", () => {
    const out = standardQuestions("Revenue Share Agreement", [{ question: "Why here?" }], [
      { name: "Traction", score: null },
      { name: "Debt", score: 1 },
    ]);
    expect(out.map((q) => q.from)).toEqual([
      "About this kind of deal",
      "About this kind of deal",
      "About this kind of deal",
      "From our rubric",
      "The documents couldn't answer this",
    ]);
    expect(out.at(-1)!.question).toBe("What can you show us about traction?");
  });
});

describe("cleanIdeas", () => {
  it("keeps suggestions that quote the documents and use their figures", () => {
    const out = clean({ alternatives: [alt("term_loan")], questions: [question("When is the $85,000 due?")] });
    expect(out.alternatives).toHaveLength(1);
    expect(out.questions[0].evidence[0]).toMatchObject({ doc: "a.pdf", page: 1 });
    expect(out.removed).toBe(0);
  });

  it("removes invented figures and unbacked quotes", () => {
    const out = clean({
      alternatives: [alt("term_loan", "A loan at 9% interest."), alt("safe", "Capped at 1.5x.")],
      questions: [question("Is $200,000 enough?"), question("Why?", "never written anywhere")],
    });
    expect(out).toMatchObject({ alternatives: [], questions: [], removed: 4 });
  });

  it("removes the structure already offered, repeats and unknown ones", () => {
    const out = clean({ alternatives: [alt("revenue_share"), alt("safe"), alt("safe"), alt("lottery"), alt("hybrid")] });
    expect(out.alternatives.map((a) => a.structureId)).toEqual(["safe", "hybrid"]);
    expect(out.removed).toBe(3);
  });
});

describe("generateIdeas", () => {
  const client = (body: object) =>
    ({ chat: { completions: { create: async () => ({ choices: [{ message: { content: JSON.stringify(body) } }] }) } } }) as never;
  const input = { securityType: "Revenue Share Agreement", sources: pages };

  it("returns what survives the checks, and fails if nothing does", async () => {
    const good = { alternatives: [alt("term_loan")], questions: [] };
    expect((await generateIdeas(input, { client: client(good), model: "m" })).alternatives).toHaveLength(1);
    const bad = { alternatives: [alt("revenue_share")], questions: [] };
    await expect(generateIdeas(input, { client: client(bad), model: "m" })).rejects.toThrow(/backed/);
  });
});
