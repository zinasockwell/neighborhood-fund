import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/config/questions";
import { parseAnswers } from "@/lib/answers";
import { answeredCount, answersMarkdown, checkAnswer, describeAnswer, firstUnanswered, isComplete, notesMarkdown, type Note } from "@/lib/chat";
import { dummyForm } from "./helpers/dummy";

const q = (id: string) => QUESTIONS.find((x) => x.id === id)!;

describe("checkAnswer", () => {
  it("accepts only listed options for single questions", () => {
    expect(checkAnswer(q("horizon"), "2–5 years")).toEqual({ ok: true, value: "2–5 years" });
    expect(checkAnswer(q("horizon"), "forever").ok).toBe(false);
    expect(checkAnswer(q("horizon"), ["2–5 years"]).ok).toBe(false);
  });

  it("needs a full ranking with no repeats", () => {
    const items = (q("goals") as { items: string[] }).items;
    expect(checkAnswer(q("goals"), [...items].reverse()).ok).toBe(true);
    expect(checkAnswer(q("goals"), items.slice(1)).ok).toBe(false);
    expect(checkAnswer(q("goals"), [items[0], items[0], items[1]]).ok).toBe(false);
  });

  it("checks multi choices and keeps a trimmed write-in", () => {
    expect(checkAnswer(q("sectors"), { selected: ["Retail"], other: "  Bookshops " })).toEqual({
      ok: true,
      value: { selected: ["Retail"], other: "Bookshops" },
    });
    expect(checkAnswer(q("sectors"), { selected: [] })).toEqual({ ok: true, value: { selected: [] } });
    expect(checkAnswer(q("sectors"), { selected: ["Casinos"] }).ok).toBe(false);
    expect(checkAnswer(q("sectors"), { selected: ["Retail", "Retail"] }).ok).toBe(false);
  });

  it("allows free text, including empty, up to a limit", () => {
    expect(checkAnswer(q("anything_else"), "")).toEqual({ ok: true, value: "" });
    expect(checkAnswer(q("anything_else"), "x".repeat(3001)).ok).toBe(false);
    expect(checkAnswer(q("anything_else"), 5).ok).toBe(false);
  });
});

describe("progress", () => {
  const full = parseAnswers(dummyForm(0)).answers;

  it("finds the next question and knows when everything is answered", () => {
    expect(firstUnanswered({})?.id).toBe(QUESTIONS[0].id);
    const { goals, ...rest } = full;
    expect(goals).toBeDefined();
    expect(firstUnanswered(rest)?.id).toBe("goals");
    expect(isComplete(rest)).toBe(false);
    expect(isComplete(full)).toBe(true);
    expect(answeredCount(full)).toBe(QUESTIONS.length);
  });

  it("does not call an invalid saved answer complete", () => {
    expect(isComplete({ ...full, horizon: "someday" })).toBe(false);
  });
});

describe("describeAnswer", () => {
  it("reads naturally", () => {
    expect(describeAnswer(q("goals"), ["A", "B", "C"])).toBe("1. A  2. B  3. C");
    expect(describeAnswer(q("sectors"), { selected: ["Retail"], other: "Bookshops" })).toBe("Retail, Bookshops (written in)");
    expect(describeAnswer(q("sectors"), { selected: [] })).toBe("None of these");
    expect(describeAnswer(q("anything_else"), "")).toBe("Skipped");
  });
});

describe("notesMarkdown", () => {
  const note = (id: number, questionId: string | null, kind: Note["kind"], text: string, createdAt: string): Note => ({
    id,
    questionId,
    kind,
    text,
    createdAt,
  });

  it("says so when empty", () => {
    expect(notesMarkdown([])).toContain("Nothing here yet");
  });

  it("groups comments by question in questionnaire order, then questions", () => {
    const md = notesMarkdown([
      note(2, "horizon", "comment", "Maybe longer\nif I know them", "2026-12-13T15:00:00Z"),
      note(1, "goals", "comment", "Community first", "2026-12-12T15:00:00Z"),
      note(3, "horizon", "question", "What is a normal return?", "2026-12-13T16:00:00Z"),
    ]);
    expect(md.indexOf("## 1.")).toBeLessThan(md.indexOf("## 6."));
    expect(md).toContain("- 2026-12-12: Community first");
    expect(md).toContain("- 2026-12-13: Maybe longer\n  if I know them");
    expect(md).toContain("## Questions to look into\n\n- 2026-12-13: What is a normal return?");
  });
});

describe("answersMarkdown", () => {
  const first = parseAnswers(dummyForm(0)).answers;
  const second = { ...first, horizon: "5+ years" };

  it("lists every pass, newest first, numbered in the order they were saved", () => {
    const md = answersMarkdown([
      { createdAt: "2026-12-01T15:00:00Z", answers: first },
      { createdAt: "2026-12-20T15:00:00Z", answers: second },
    ]);
    expect(md.indexOf("## Pass 2, saved 2026-12-20 (current)")).toBeLessThan(md.indexOf("## Pass 1, saved 2026-12-01"));
    expect(md).toContain("**How long can your money be tied up?**");
    expect(md).toContain("5+ years");
    expect(md).toContain("Under 2 years"); // the first pass's answer is still there
    expect(md).toMatch(/ → /); // rankings read in one line
  });

  it("says so when nothing is saved", () => {
    expect(answersMarkdown([])).toContain("Nothing saved yet.");
  });
});
