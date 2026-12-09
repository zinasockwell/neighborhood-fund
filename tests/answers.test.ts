import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/config/questions";
import { parseAnswers, rankField, type MultiAnswer } from "@/lib/answers";
import { copyForm, dummyForm } from "./helpers/dummy";

const goals = QUESTIONS.find((q) => q.type === "rank")!;
const required = QUESTIONS.filter((q) => q.type !== "text" && q.type !== "multi").map((q) => q.id);

describe("parseAnswers with dummy answers", () => {
  it("accepts a complete dummy submission for every variant", () => {
    for (let variant = 0; variant < 5; variant++) {
      const { errors, answers } = parseAnswers(dummyForm(variant));
      expect(errors).toEqual({});
      // every question gets an entry
      expect(Object.keys(answers).sort()).toEqual(QUESTIONS.map((q) => q.id).sort());
    }
  });

  it("keeps the ranking in the order submitted", () => {
    const { answers } = parseAnswers(dummyForm(0));
    expect(answers[goals.id]).toEqual((goals as { items: string[] }).items);
    const rotated = parseAnswers(dummyForm(1)).answers[goals.id] as string[];
    expect(rotated[0]).toBe((goals as { items: string[] }).items[1]);
  });

  it("stores multi-select choices and the free-text 'other' box", () => {
    const { answers } = parseAnswers(dummyForm(0));
    const sectors = answers["sectors"] as MultiAnswer;
    expect(sectors.selected).toHaveLength(2);
    expect(sectors.other).toBe("dummy other 0");
  });
});

describe("parseAnswers rejects bad submissions", () => {
  it("flags every required question when the form is empty", () => {
    const { errors } = parseAnswers(new FormData());
    expect(Object.keys(errors).sort()).toEqual([...required].sort());
  });

  it("allows skipping the optional questions (multi-select and free text)", () => {
    const form = dummyForm(0);
    form.delete("sectors");
    form.delete("sectors__other");
    form.delete("off_limits");
    form.delete("anything_else");
    expect(parseAnswers(form).errors).toEqual({});
  });

  it("rejects the same goal used twice in the ranking", () => {
    const form = copyForm(dummyForm(0));
    form.set(rankField(goals, 2), form.get(rankField(goals, 1)) as string);
    expect(parseAnswers(form).errors[goals.id]).toMatch(/only have one rank/i);
  });

  it("rejects an unranked goal", () => {
    const form = copyForm(dummyForm(0));
    form.delete(rankField(goals, 3));
    expect(parseAnswers(form).errors[goals.id]).toMatch(/rank every goal/i);
  });

  it("rejects an answer that isn't one of the offered options", () => {
    const form = dummyForm(0, { horizon: "Forever" });
    expect(parseAnswers(form).errors["horizon"]).toBeDefined();
  });

  it("ignores multi-select values that aren't real options", () => {
    const form = dummyForm(0, { sectors: ["Food & drink", "Hacked"] });
    const { answers } = parseAnswers(form);
    expect((answers["sectors"] as MultiAnswer).selected).toEqual(["Food & drink"]);
  });

  it("trims whitespace and drops an empty 'other' box", () => {
    const form = dummyForm(0);
    form.set("sectors__other", "   ");
    form.set("anything_else", "  hello  ");
    const { answers } = parseAnswers(form);
    expect((answers["sectors"] as MultiAnswer).other).toBeUndefined();
    expect(answers["anything_else"]).toBe("hello");
  });
});
