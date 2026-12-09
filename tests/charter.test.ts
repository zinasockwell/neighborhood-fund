import { describe, expect, it } from "vitest";
import { charterText, emptyCharter, parseCharter } from "@/lib/charter";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
const complete = { mission: "Back local shops", thesis: "Profitable places", groundRules: "No chains" };

describe("parseCharter", () => {
  it("accepts the three required sections; risk tolerance is optional", () => {
    const { content, errors } = parseCharter(form(complete));
    expect(errors).toEqual({});
    expect(content).toMatchObject({ ...complete, riskTolerance: "", decisions: [] });
  });

  it("asks for each missing required section, and trims whitespace", () => {
    const { errors } = parseCharter(form({ mission: "   ", thesis: "ok", groundRules: "" }));
    expect(Object.keys(errors).sort()).toEqual(["groundRules", "mission"]);
    expect(parseCharter(form({ ...complete, mission: "  hello  " })).content.mission).toBe("hello");
  });

  it("rejects over-long text", () => {
    const { errors } = parseCharter(form({ ...complete, thesis: "x".repeat(4001) }));
    expect(errors.thesis).toMatch(/under 4000/);
  });

  it("keeps filled-in decisions and skips blank ones", () => {
    const { content } = parseCharter(
      form({
        ...complete,
        decisionCount: "3",
        decision_title_0: "Horizon", decision_question_0: "How long?", decision_0: "Up to 5 years",
        decision_title_1: "Local", decision_question_1: "What is local?", decision_1: "   ",
        decision_title_2: "Process", decision_question_2: "", decision_2: "Majority",
      }),
    );
    expect(content.decisions).toEqual([
      { title: "Horizon", question: "How long?", decision: "Up to 5 years" },
      { title: "Process", question: "", decision: "Majority" },
    ]);
  });

  it("ignores a nonsense decision count, and caps a huge one at 20 rows", () => {
    expect(parseCharter(form({ ...complete, decisionCount: "abc" })).content.decisions).toEqual([]);
    expect(parseCharter(form({ ...complete, decisionCount: "-4" })).content.decisions).toEqual([]);
    const many: Record<string, string> = { ...complete, decisionCount: "1000000000" };
    for (let i = 0; i < 25; i++) Object.assign(many, { [`decision_title_${i}`]: `T${i}`, [`decision_${i}`]: "yes" });
    expect(parseCharter(form(many)).content.decisions).toHaveLength(20);
  });
});

describe("charterText", () => {
  it("labels each section and decision, leaving out empty ones", () => {
    const text = charterText({
      ...emptyCharter(),
      mission: "Back local shops",
      decisions: [{ title: "Horizon", question: "How long?", decision: "Up to 5 years" }],
    });
    expect(text).toContain("MISSION\nBack local shops");
    expect(text).toContain("Question: Horizon — How long?\nDecision: Up to 5 years");
    expect(text).not.toContain("THESIS");
    expect(text).not.toContain("RISK TOLERANCE");
  });
});
