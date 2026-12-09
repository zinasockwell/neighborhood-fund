import { describe, expect, it } from "vitest";
import { analyze, answersFingerprint, type Finding } from "@/lib/analysis";
import { parseAnswers, type Answers } from "@/lib/answers";
import { dummyForm } from "./helpers/dummy";

// A dummy member's answers, with specific answers overridden.
function member(overrides: Record<string, string | string[]> = {}, variant = 0): Answers {
  const { answers, errors } = parseAnswers(dummyForm(variant, overrides));
  expect(errors).toEqual({});
  return answers;
}
function find(analysis: ReturnType<typeof analyze>, id: string): Finding {
  const f = analysis.findings.find((x) => x.questionId === id);
  expect(f, `finding for ${id}`).toBeDefined();
  return f!;
}
const same = (n: number, overrides: Record<string, string | string[]>) =>
  Array.from({ length: n }, () => member(overrides));

describe("single-choice questions (the words-only sentences the AI sees)", () => {
  it("unanimous: everyone chose the same option", () => {
    const f = find(analyze(same(4, { local: "Our neighborhood" })), "local");
    expect(f.agreement).toBe("unanimous");
    expect(f.summary).toBe("Everyone chose “Our neighborhood”.");
  });

  it("mostly aligned: three of four agree, and it names the others without counting", () => {
    const answers = [
      ...same(3, { decision_process: "Majority" }),
      member({ decision_process: "Consensus" }),
    ];
    const f = find(analyze(answers), "decision_process");
    expect(f.agreement).toBe("mostly_aligned");
    expect(f.summary).toBe("Most of the group chose “Majority”; others chose “Consensus”.");
  });

  it("split: two against two", () => {
    const answers = [
      ...same(2, { decision_process: "Majority" }),
      ...same(2, { decision_process: "Consensus" }),
    ];
    const f = find(analyze(answers), "decision_process");
    expect(f.agreement).toBe("split");
    expect(f.summary).toMatch(/split between/);
  });

  it("ordered questions say how wide the range is", () => {
    const wide = analyze([member({ horizon: "Under 2 years" }), member({ horizon: "5+ years" })]);
    expect(find(wide, "horizon").spread).toBe("wide");
    expect(find(wide, "horizon").summary).toBe("The group is split, from “Under 2 years” to “5+ years”.");

    const close = analyze([member({ horizon: "Under 2 years" }), member({ horizon: "2–5 years" })]);
    expect(find(close, "horizon").spread).toBe("close");
  });

  it("needs at least two answers to compare", () => {
    expect(find(analyze([member()]), "local").agreement).toBe("not_enough_answers");
  });
});

describe("money questions: the AI-facing sentence never names an amount", () => {
  it("describes closeness without naming any amount", () => {
    const answers = [member({ annual_amount: "$0–500" }), member({ annual_amount: "$5K+" })];
    const f = find(analyze(answers), "annual_amount");
    expect(f.summary).toBe("Answers are far apart.");
    expect(f.summary).not.toMatch(/\$/);
  });

  it("says so when everyone gave the same answer, still without the amount", () => {
    const f = find(analyze(same(3, { per_deal: "$250–1K" })), "per_deal");
    expect(f.summary).toBe("Everyone gave the same answer.");
  });
});

describe("goal ranking", () => {
  const rank = (a: string, b: string, c: string) => ({
    goals__rank_1: a, goals__rank_2: b, goals__rank_3: c,
  });

  it("unanimous when everyone ranks the same goal first", () => {
    const answers = same(4, rank("Learning how to invest", "Community impact", "Financial return"));
    const f = find(analyze(answers), "goals");
    expect(f.agreement).toBe("unanimous");
    expect(f.summary).toContain("Everyone ranks “Learning how to invest” first.");
    expect(f.summary).toContain("Everyone ranks “Financial return” last.");
  });

  it("split when different goals come first", () => {
    const answers = [
      member(rank("Financial return", "Community impact", "Learning how to invest")),
      member(rank("Community impact", "Financial return", "Learning how to invest")),
      member(rank("Learning how to invest", "Community impact", "Financial return")),
      member(rank("Learning how to invest", "Financial return", "Community impact")),
    ];
    const f = find(analyze(answers), "goals");
    expect(f.agreement).toBe("split");
    expect(f.summary).toContain("split on what comes first");
  });
});

describe("multi-select questions", () => {
  it("separates what everyone, some, and nobody selected", () => {
    const answers = [
      member({ sectors: ["Food & drink", "Retail"] }),
      member({ sectors: ["Food & drink"] }),
    ];
    const f = find(analyze(answers), "sectors");
    expect(f.summary).toContain("Everyone selected “Food & drink”.");
    expect(f.summary).toContain("Some selected “Retail”.");
    expect(f.summary).toMatch(/Nobody selected .*“Services”/);
  });

  it("flags a question nobody addressed", () => {
    // Everyone left "Anything off-limits?" empty (no checkbox, no write-in).
    const answers = [member(), member()].map((a) => ({ ...a, off_limits: { selected: [] as string[] } }));
    const result = analyze(answers);
    expect(result.unaddressed).toContain("Anything off-limits?");
    expect(result.findings.find((f) => f.questionId === "off_limits")).toBeUndefined();
  });
});

describe("experience gap", () => {
  it("true when the group spans beginners to experienced investors", () => {
    const a = analyze([member({ experience: "None" }), member({ experience: "Active investor" })]);
    expect(a.experienceGap).toBe(true);
  });
  it("false when experience levels are close", () => {
    const a = analyze([member({ experience: "None" }), member({ experience: "Some, like a retirement account" })]);
    expect(a.experienceGap).toBe(false);
  });
});

describe("free-text snippets", () => {
  const answers = [
    member({ anything_else: "I'm new to this" }),
    member({ anything_else: "I care about local jobs" }),
    member({ anything_else: "   " }), // blank: dropped
  ];

  it("collects write-ins and free text, drops blanks", () => {
    const { snippets } = analyze(answers);
    expect(snippets).toContain("I'm new to this");
    expect(snippets).toContain("I care about local jobs");
    expect(snippets.some((s) => s.trim() === "")).toBe(false);
    expect(snippets.filter((s) => s.startsWith("dummy other")).length).toBeGreaterThan(0);
  });

  it("shuffles so order can't hint at who wrote what", () => {
    const first = analyze(answers, { rng: () => 0 }).snippets;
    const second = analyze(answers, { rng: () => 0.99 }).snippets;
    expect([...first].sort()).toEqual([...second].sort());
    expect(first).not.toEqual(second);
  });
});

describe("no counts in the sentences the AI is given", () => {
  it("never says how many people chose what", () => {
    const answers = [member({}, 0), member({}, 1), member({}, 2), member({}, 3)];
    const text = analyze(answers).findings.map((f) => f.summary).join(" ");
    expect(text).not.toMatch(/\b(\d+|one|two|three|four)\s+(of|members?|people|person)\b/i);
  });
});

describe("tallies (what the group sees: chosen answers and how many chose each)", () => {
  it("counts each chosen answer and leaves out answers nobody chose", () => {
    const answers = [
      member({ decision_process: "Majority" }),
      member({ decision_process: "Majority" }),
      member({ decision_process: "Majority" }),
      member({ decision_process: "Consensus" }),
    ];
    const t = find(analyze(answers), "decision_process").tally!;
    expect(t.answered).toBe(4);
    expect(t.options).toEqual([
      { option: "Majority", count: 3 },
      { option: "Consensus", count: 1 },
    ]);
  });

  it("keeps the question's own order for ordered questions (shortest to longest)", () => {
    const answers = [
      member({ horizon: "5+ years" }),
      member({ horizon: "5+ years" }),
      member({ horizon: "Under 2 years" }),
    ];
    const t = find(analyze(answers), "horizon").tally!;
    expect(t.options.map((o) => o.option)).toEqual(["Under 2 years", "5+ years"]);
    expect(t.options.map((o) => o.count)).toEqual([1, 2]);
  });

  it("counts money answers too", () => {
    const answers = [member({ annual_amount: "$0–500" }), member({ annual_amount: "$5K+" }), member({ annual_amount: "$5K+" })];
    const t = find(analyze(answers), "annual_amount").tally!;
    expect(t.options).toEqual([
      { option: "$0–500", count: 1 }, // ordered question: lowest to highest
      { option: "$5K+", count: 2 },
    ]);
  });

  it("every count adds up to the number of people who answered", () => {
    const answers = [member({}, 0), member({}, 1), member({}, 2), member({}, 3)];
    for (const f of analyze(answers).findings) {
      if (f.tally?.label === "Selected") continue; // multi-select: people can pick several
      const total = f.tally!.options.reduce((a, o) => a + o.count, 0);
      expect(total, f.questionId).toBe(f.tally!.answered);
    }
  });

  it("goals: counts who ranked each goal first", () => {
    const f = find(analyze(same(4, {})), "goals");
    expect(f.tally!.label).toBe("Ranked first");
    expect(f.tally!.options.reduce((a, o) => a + o.count, 0)).toBe(4);
  });

  it("multi-select: counts members who selected each option, plus written-in answers", () => {
    const answers = [
      member({ sectors: ["Food & drink", "Retail"], sectors__other: "Bookshops" }),
      member({ sectors: ["Food & drink"], sectors__other: "" }),
    ];
    const t = find(analyze(answers), "sectors").tally!;
    expect(t.answered).toBe(2);
    expect(t.options).toEqual([
      { option: "Food & drink", count: 2 },
      { option: "Retail", count: 1 },
      { option: "Other (written in)", count: 1 },
    ]);
  });

  it("shows what has been answered even before there is enough to compare", () => {
    const f = find(analyze([member({ local: "Our neighborhood" })]), "local");
    expect(f.agreement).toBe("not_enough_answers");
    expect(f.tally).toEqual({ label: undefined, answered: 1, options: [{ option: "Our neighborhood", count: 1 }] });
  });
});

describe("answersFingerprint (is a saved summary out of date?)", () => {
  const base = { zina: member({}, 0), malek: member({}, 1) };

  it("is the same for the same answers, whatever the key order", () => {
    const reordered = { malek: base.malek, zina: base.zina };
    expect(answersFingerprint(reordered)).toBe(answersFingerprint(base));
  });

  it("changes when someone edits an answer", () => {
    const edited = { ...base, malek: member({ horizon: "5+ years" }, 1) };
    expect(answersFingerprint(edited)).not.toBe(answersFingerprint(base));
  });

  it("changes when another member answers", () => {
    expect(answersFingerprint({ ...base, jeremy: member({}, 2) })).not.toBe(answersFingerprint(base));
  });
});
