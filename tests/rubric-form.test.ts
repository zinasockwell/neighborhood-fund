import { describe, expect, it } from "vitest";
import { parseRubricForm } from "@/lib/rubric-form";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

const base = {
  s_count: "2", c_count: "3", q_count: "2",
  s_name_0: "Local", s_rule_0: "Within walking distance", s_basis_0: "walking distance",
  s_name_1: "", s_rule_1: "", s_basis_1: "",
  c_name_0: "Risk", c_desc_0: "d", c_weight_0: "3", c_low_0: "l", c_mid_0: "m", c_high_0: "h", c_look_0: "Risk factors", c_basis_0: "lose it all",
  c_name_1: "Terms", c_desc_1: "d", c_weight_1: "1", c_low_1: "l", c_mid_1: "m", c_high_1: "h", c_look_1: "Offering terms", c_basis_1: "5 years",
  c_name_2: "", c_weight_2: "", c_look_2: "Offering terms",
  q_text_0: "Who covers losses?", q_basis_0: "lose it all",
  q_text_1: "",
};

describe("parseRubricForm", () => {
  it("reads rows, skips blank ones, and rescales weights to 100", () => {
    const { rubric, errors } = parseRubricForm(form(base));
    expect(errors).toEqual({});
    expect(rubric.hardScreens).toEqual([{ name: "Local", rule: "Within walking distance", basis: "walking distance" }]);
    expect(rubric.criteria.map((c) => [c.name, c.weight])).toEqual([["Risk", 75], ["Terms", 25]]);
    expect(rubric.founderQuestions).toEqual([{ question: "Who covers losses?", basis: "lose it all" }]);
  });

  it("drops rows ticked Remove", () => {
    const { rubric } = parseRubricForm(form({ ...base, c_remove_1: "on", q_remove_0: "on", s_remove_0: "on" }));
    expect(rubric.criteria.map((c) => c.name)).toEqual(["Risk"]);
    expect(rubric.criteria[0].weight).toBe(100);
    expect(rubric.founderQuestions).toEqual([]);
    expect(rubric.hardScreens).toEqual([]);
  });

  it("marks rows the group adds by hand", () => {
    const { rubric } = parseRubricForm(form({ ...base, c_name_2: "Community", c_weight_2: "2", c_basis_2: "" }));
    expect(rubric.criteria.at(-1)).toMatchObject({ name: "Community", basis: "Added by the group" });
  });

  it("flags a missing or negative weight, and an unknown 'look in'", () => {
    expect(parseRubricForm(form({ ...base, c_weight_0: "" })).errors.c_weight_0).toBeDefined();
    expect(parseRubricForm(form({ ...base, c_weight_0: "-2" })).errors.c_weight_0).toBeDefined();
    expect(parseRubricForm(form({ ...base, c_weight_0: "abc" })).errors.c_weight_0).toBeDefined();
    expect(parseRubricForm(form({ ...base, c_look_0: "Somewhere else" })).errors.c_look_0).toBeDefined();
  });

  it("requires at least one criterion, and a rule for each screen", () => {
    expect(parseRubricForm(form({ ...base, c_remove_0: "on", c_remove_1: "on" })).errors.general).toMatch(/at least one criterion/);
    expect(parseRubricForm(form({ ...base, s_rule_0: "" })).errors.s_rule_0).toBeDefined();
  });

  it("rejects over-long text and ignores absurd row counts", () => {
    expect(parseRubricForm(form({ ...base, c_desc_0: "x".repeat(601) })).errors.c_desc_0).toMatch(/under 600/);
    const { rubric } = parseRubricForm(form({ ...base, c_count: "999999" }));
    expect(rubric.criteria).toHaveLength(2);
  });
});
