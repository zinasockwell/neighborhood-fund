import { beforeEach, describe, expect, it, vi } from "vitest";
import { MEMBERS } from "@/config/members";
import { answersFingerprint } from "@/lib/analysis";
import { parseAnswers, type Answers } from "@/lib/answers";
import { dummyForm } from "./helpers/dummy";

// Stand-ins for the database, the AI and the signed-in member, so these tests
// never touch real data or spend any AI allowance.
const mocks = vi.hoisted(() => ({
  member: undefined as { id: string; name: string } | undefined,
  answers: {} as Record<string, unknown>,
  saveSummary: vi.fn(),
  generateAgenda: vi.fn(),
}));
vi.mock("@/lib/member", () => ({ getCurrentMember: async () => mocks.member }));
vi.mock("@/lib/questionnaire", () => ({ getAllAnswers: async () => mocks.answers }));
vi.mock("@/lib/summaries", () => ({ saveSummary: mocks.saveSummary }));
vi.mock("@/lib/summary-ai", () => ({ generateAgenda: mocks.generateAgenda }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { generateSummary } from "@/app/questionnaire/summary/actions";

const everyone = (): Record<string, Answers> =>
  Object.fromEntries(MEMBERS.map((m, i) => [m.id, parseAnswers(dummyForm(i)).answers]));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.member = MEMBERS[0];
  mocks.answers = everyone();
  mocks.generateAgenda.mockResolvedValue({
    agenda: { agenda: [], explainFirst: [], quotes: [] },
    warnings: [],
    model: "gpt-4o-mini",
  });
});

describe("generateSummary", () => {
  it("refuses when nobody has picked a name", async () => {
    mocks.member = undefined;
    expect((await generateSummary({})).error).toMatch(/pick your name/i);
    expect(mocks.generateAgenda).not.toHaveBeenCalled();
  });

  it("waits until every member has answered, naming who is missing, and spends nothing", async () => {
    const partial = everyone();
    delete partial[MEMBERS[1].id];
    delete partial[MEMBERS[3].id];
    mocks.answers = partial;
    const result = await generateSummary({});
    expect(result.error).toBe(`Still waiting on ${MEMBERS[1].name}, ${MEMBERS[3].name}.`);
    expect(mocks.generateAgenda).not.toHaveBeenCalled();
    expect(mocks.saveSummary).not.toHaveBeenCalled();
  });

  it("ignores answers from anyone who isn't in the member list", async () => {
    mocks.answers = { ...everyone(), stranger: parseAnswers(dummyForm(9)).answers };
    await generateSummary({});
    expect(mocks.saveSummary.mock.calls[0][0].memberCount).toBe(MEMBERS.length);
  });

  it("saves the summary with who made it and a fingerprint of the answers used", async () => {
    mocks.member = MEMBERS[2];
    const result = await generateSummary({});
    expect(result).toEqual({ done: true });

    const saved = mocks.saveSummary.mock.calls[0][0];
    expect(saved.createdBy).toBe(MEMBERS[2].id);
    expect(saved.memberCount).toBe(MEMBERS.length);
    expect(saved.model).toBe("gpt-4o-mini");
    expect(saved.fingerprint).toBe(answersFingerprint(everyone()));
  });

  it("never sends member names or ids to the AI", async () => {
    await generateSummary({});
    const [analysis, names] = mocks.generateAgenda.mock.calls[0];
    // names are passed only so the AI's reply can be checked for them
    expect(names).toEqual(MEMBERS.map((m) => m.name));
    const sent = JSON.stringify(analysis);
    for (const m of MEMBERS) {
      expect(sent).not.toContain(m.id);
      expect(sent).not.toContain(m.name);
    }
  });

  it("gives a friendly message, and saves nothing, when the AI fails", async () => {
    mocks.generateAgenda.mockRejectedValue(new Error("Model not allowed"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await generateSummary({});
    expect(result.error).toMatch(/try again/i);
    expect(result.error).not.toMatch(/Model not allowed/); // no raw errors shown
    expect(mocks.saveSummary).not.toHaveBeenCalled();
  });
});
