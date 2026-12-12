import { describe, expect, it } from "vitest";
import { latestPerMember, parseOutcome, parseView, visibleViews, type ViewEntry } from "@/lib/decision";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

describe("parseView", () => {
  it("accepts a view and cleans up the amount", () => {
    expect(parseView(form({ stance: "invest", reason: " Good terms ", amount: "$1,250.40" })).value).toEqual({
      stance: "invest",
      reason: "Good terms",
      amount: 1250,
    });
  });

  it("needs a stance and a reason", () => {
    const { value, errors } = parseView(form({ stance: "maybe", reason: "  " }));
    expect(value).toBeUndefined();
    expect(Object.keys(errors).sort()).toEqual(["reason", "stance"]);
  });

  it("keeps an amount only for someone leaning toward investing", () => {
    expect(parseView(form({ stance: "pass", reason: "No", amount: "500" })).value?.amount).toBeNull();
    expect(parseView(form({ stance: "invest", reason: "Yes" })).value?.amount).toBeNull();
  });

  it("rejects silly amounts and overlong reasons", () => {
    for (const amount of ["abc", "-5", "0", "99999999"]) {
      expect(parseView(form({ stance: "invest", reason: "Yes", amount })).errors.amount).toBeTruthy();
    }
    expect(parseView(form({ stance: "pass", reason: "x".repeat(3001) })).errors.reason).toBeTruthy();
  });
});

describe("parseOutcome", () => {
  it("needs an outcome and a summary; disagreement is optional", () => {
    expect(parseOutcome(form({ outcome: "pass", summary: "Too risky" })).value).toEqual({
      outcome: "pass",
      summary: "Too risky",
      dissent: "",
    });
    expect(Object.keys(parseOutcome(form({ outcome: "other", summary: "" })).errors).sort()).toEqual(["outcome", "summary"]);
  });
});

const entry = (memberId: string, createdAt: string, stance: ViewEntry["stance"] = "invest"): ViewEntry => ({
  memberId,
  stance,
  reason: "r",
  amount: null,
  createdAt,
});

describe("latestPerMember", () => {
  it("keeps each member's newest entry, whatever the order", () => {
    const out = latestPerMember([entry("a", "2026-01-02", "pass"), entry("a", "2026-01-01"), entry("b", "2026-01-01")]);
    expect(out.find((e) => e.memberId === "a")?.stance).toBe("pass");
    expect(out).toHaveLength(2);
  });
});

describe("visibleViews", () => {
  const all = [entry("a", "1"), entry("b", "1"), entry("c", "1")];

  it("hides everyone else's views until the viewer has recorded theirs", () => {
    const hidden = visibleViews(all, "d");
    expect(hidden.others).toEqual([]);
    expect(hidden.mine).toBeUndefined();
    expect(hidden).toMatchObject({ recorded: ["a", "b", "c"], hiddenCount: 3 });
  });

  it("shows the others once the viewer has recorded", () => {
    const shown = visibleViews(all, "a");
    expect(shown.mine?.memberId).toBe("a");
    expect(shown.others.map((e) => e.memberId)).toEqual(["b", "c"]);
    expect(shown.hiddenCount).toBe(0);
  });
});
