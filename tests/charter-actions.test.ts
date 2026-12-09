import { beforeEach, describe, expect, it, vi } from "vitest";
import { MEMBERS } from "@/config/members";

// Stand-ins for the signed-in member, database and AI: nothing real is touched.
const mocks = vi.hoisted(() => ({
  member: undefined as { id: string; name: string } | undefined,
  latestCharter: undefined as unknown,
  rubricsById: {} as Record<number, unknown>,
  saveCharter: vi.fn(),
  saveRubric: vi.fn(),
  activateRubric: vi.fn(),
  generateRubric: vi.fn(),
}));
vi.mock("@/lib/member", () => ({ getCurrentMember: async () => mocks.member }));
vi.mock("@/lib/charters", () => ({ saveCharter: mocks.saveCharter, getLatestCharter: async () => mocks.latestCharter }));
vi.mock("@/lib/rubrics", () => ({
  saveRubric: mocks.saveRubric,
  activateRubric: mocks.activateRubric,
  getRubric: async (id: number) => mocks.rubricsById[id],
}));
vi.mock("@/lib/rubric-ai", () => ({ generateRubric: mocks.generateRubric }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { submitCharter } from "@/app/charter/actions";
import { draftRubric, makeActive, saveRubricEdit } from "@/app/charter/rubric/actions";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const charterFields = { mission: "Back local shops", thesis: "Profitable places", groundRules: "No chains" };
const charter = { id: 7, content: { ...charterFields, riskTolerance: "", decisions: [] } };
const rubric = { hardScreens: [], criteria: [], founderQuestions: [] };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.member = MEMBERS[1];
  mocks.latestCharter = charter;
  mocks.rubricsById = { 3: { id: 3, charterId: 7, content: rubric } };
  mocks.saveCharter.mockResolvedValue(1);
  mocks.saveRubric.mockResolvedValue(1);
  mocks.generateRubric.mockResolvedValue({ rubric, warnings: [], model: "gpt-4o-mini" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("submitCharter", () => {
  it("needs a name, and checks the form before saving", async () => {
    mocks.member = undefined;
    expect((await submitCharter({}, form(charterFields))).failed).toMatch(/pick your name/i);
    mocks.member = MEMBERS[0];
    const bad = await submitCharter({}, form({ ...charterFields, mission: "" }));
    expect(bad.errors?.mission).toBeDefined();
    expect(mocks.saveCharter).not.toHaveBeenCalled();
  });

  it("saves under the signed-in member, and ignores any member id in the form", async () => {
    expect(await submitCharter({}, form({ ...charterFields, member: "zina", createdBy: "zina" }))).toEqual({ saved: true });
    expect(mocks.saveCharter.mock.calls[0][0]).toBe(MEMBERS[1].id);
  });

  it("shows a friendly message if saving fails", async () => {
    mocks.saveCharter.mockRejectedValue(new Error("db down"));
    const r = await submitCharter({}, form(charterFields));
    expect(r.failed).toMatch(/try again/i);
    expect(r.failed).not.toMatch(/db down/);
  });
});

describe("draftRubric", () => {
  it("needs a name and a saved charter, and spends nothing without them", async () => {
    mocks.member = undefined;
    expect((await draftRubric({}, form({}))).error).toMatch(/pick your name/i);
    mocks.member = MEMBERS[0];
    mocks.latestCharter = undefined;
    expect((await draftRubric({}, form({}))).error).toMatch(/charter first/i);
    expect(mocks.generateRubric).not.toHaveBeenCalled();
  });

  it("rejects over-long feedback before calling the AI", async () => {
    const r = await draftRubric({}, form({ feedback: "x".repeat(1001) }));
    expect(r.error).toMatch(/under 1000/);
    expect(mocks.generateRubric).not.toHaveBeenCalled();
  });

  it("drafts from the LATEST charter, saves a new AI version, then returns to the page", async () => {
    await expect(draftRubric({}, form({ feedback: "weigh learning more" }))).rejects.toThrow("NEXT_REDIRECT:/charter/rubric");
    expect(mocks.generateRubric.mock.calls[0][0]).toBe(charter.content);
    expect(mocks.generateRubric.mock.calls[0][1]).toMatchObject({ feedback: "weigh learning more", previous: undefined });
    expect(mocks.saveRubric.mock.calls[0][0]).toMatchObject({
      createdBy: MEMBERS[1].id, charterId: 7, source: "ai", feedback: "weigh learning more", model: "gpt-4o-mini",
    });
  });

  it("revises the rubric named in the form", async () => {
    await expect(draftRubric({}, form({ baseId: "3" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.generateRubric.mock.calls[0][1].previous).toBe(rubric);
  });

  it("gives a friendly message, and saves nothing, when the AI fails", async () => {
    mocks.generateRubric.mockRejectedValue(new Error("Model not allowed"));
    const r = await draftRubric({}, form({}));
    expect(r.error).toMatch(/try again/i);
    expect(r.error).not.toMatch(/Model not allowed/);
    expect(mocks.saveRubric).not.toHaveBeenCalled();
  });
});

describe("saveRubricEdit", () => {
  const editForm = (extra: Record<string, string> = {}) =>
    form({
      baseId: "3", s_count: "0", q_count: "0", c_count: "1",
      c_name_0: "Risk", c_weight_0: "5", c_look_0: "Risk factors", c_desc_0: "d", c_low_0: "l", c_mid_0: "m", c_high_0: "h",
      ...extra,
    });

  it("saves hand edits as a NEW version tied to the same charter", async () => {
    await expect(saveRubricEdit({}, editForm())).rejects.toThrow("NEXT_REDIRECT:/charter/rubric");
    const saved = mocks.saveRubric.mock.calls[0][0];
    expect(saved).toMatchObject({ createdBy: MEMBERS[1].id, charterId: 7, source: "edit" });
    expect(saved.content.criteria[0]).toMatchObject({ name: "Risk", weight: 100 });
  });

  it("refuses an unknown rubric, a missing name, or invalid fields", async () => {
    expect((await saveRubricEdit({}, editForm({ baseId: "99" }))).error).toMatch(/no longer exists/);
    mocks.member = undefined;
    expect((await saveRubricEdit({}, editForm())).error).toMatch(/pick your name/i);
    mocks.member = MEMBERS[0];
    expect((await saveRubricEdit({}, editForm({ c_weight_0: "" }))).errors?.c_weight_0).toBeDefined();
    expect(mocks.saveRubric).not.toHaveBeenCalled();
  });
});

describe("makeActive", () => {
  it("activates the chosen rubric for a signed-in member only", async () => {
    await makeActive(form({ id: "3" }));
    expect(mocks.activateRubric).toHaveBeenCalledWith(3);
    vi.clearAllMocks();
    mocks.member = undefined;
    await makeActive(form({ id: "3" }));
    await makeActive(form({ id: "abc" }));
    expect(mocks.activateRubric).not.toHaveBeenCalled();
  });
});
