import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  member: vi.fn(),
  saveDeal: vi.fn(),
  getDeal: vi.fn(),
  saveDocument: vi.fn(),
  getDocuments: vi.fn(),
  saveAnalysis: vi.fn(),
  rubric: vi.fn(),
  score: vi.fn(),
  saveIdeas: vi.fn(),
  ideas: vi.fn(),
  runs: vi.fn(),
  charter: vi.fn(),
}));
vi.mock("@/lib/member", () => ({ getCurrentMember: mocks.member }));
vi.mock("@/lib/deals", () => ({ saveDeal: mocks.saveDeal, getDeal: mocks.getDeal, saveDocument: mocks.saveDocument, getDocuments: mocks.getDocuments }));
vi.mock("@/lib/analyses", () => ({ saveAnalysis: mocks.saveAnalysis, saveIdeas: mocks.saveIdeas, listAnalyses: mocks.runs }));
vi.mock("@/lib/charters", () => ({ getLatestCharter: mocks.charter }));
vi.mock("@/lib/ideas-ai", () => ({ generateIdeas: mocks.ideas }));
vi.mock("@/lib/rubric-choice", () => ({ rubricForScoring: mocks.rubric }));
vi.mock("@/lib/score-ai", () => ({ scoreDeal: mocks.score }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { addDocument, createDeal, runIdeas, runScoring } from "@/app/deals/actions";
import { PLACEHOLDER_RUBRIC } from "@/config/placeholder-rubric";
import { parseFormC } from "@/lib/formc";

const xml = readFileSync(new URL("./fixtures/form-c.xml", import.meta.url), "utf8");
const doc = { name: "document_1.pdf", pages: [{ text: "Hello", method: "ocr" as const, confidence: 90 }] };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.member.mockResolvedValue({ id: "tester", name: "Tester" });
  mocks.saveDeal.mockResolvedValue(7);
  mocks.getDeal.mockResolvedValue({ id: 7 });
});

describe("createDeal", () => {
  it("saves facts parsed on the server", async () => {
    expect(await createDeal(xml)).toEqual({ ok: true, id: 7 });
    expect(mocks.saveDeal).toHaveBeenCalledWith("tester", expect.objectContaining({ cik: "0009999999" }));
  });

  it("refuses signed-out users, other files and huge input", async () => {
    expect(await createDeal("<xml/>")).toMatchObject({ ok: false });
    expect(await createDeal("x".repeat(300_000))).toMatchObject({ ok: false });
    mocks.member.mockResolvedValue(undefined);
    expect(await createDeal(xml)).toMatchObject({ ok: false });
    expect(mocks.saveDeal).not.toHaveBeenCalled();
  });
});

describe("addDocument", () => {
  it("saves a document to an existing deal", async () => {
    expect(await addDocument(7, doc)).toEqual({ ok: true });
    expect(mocks.saveDocument).toHaveBeenCalledWith(7, doc);
  });

  it("refuses empty documents, unknown deals and signed-out users", async () => {
    expect(await addDocument(7, { name: "a.pdf", pages: [] })).toMatchObject({ ok: false });
    mocks.getDeal.mockResolvedValue(undefined);
    expect(await addDocument(8, doc)).toMatchObject({ ok: false });
    mocks.member.mockResolvedValue(undefined);
    expect(await addDocument(7, doc)).toMatchObject({ ok: false });
    expect(mocks.saveDocument).not.toHaveBeenCalled();
  });
});

describe("runScoring", () => {
  const form = () => {
    const f = new FormData();
    f.set("dealId", "7");
    return f;
  };
  beforeEach(() => {
    mocks.getDeal.mockResolvedValue({ id: 7, facts: parseFormC(xml) });
    mocks.getDocuments.mockResolvedValue([doc]);
    mocks.score.mockResolvedValue({ screens: [], criteria: [], droppedQuotes: 0, model: "m" });
  });

  it("uses the placeholder when the group has no rubric, and saves the run", async () => {
    expect(await runScoring({}, form())).toEqual({});
    expect(mocks.score.mock.calls[0][0]).toBe(PLACEHOLDER_RUBRIC);
    expect(mocks.saveAnalysis).toHaveBeenCalledWith(7, "tester", "m", expect.objectContaining({ rubricId: null, pagesTotal: 1 }));
  });

  it("uses the group's rubric when there is one", async () => {
    mocks.rubric.mockResolvedValue({ id: 3, content: { hardScreens: [], criteria: [], founderQuestions: [] } });
    await runScoring({}, form());
    expect(mocks.saveAnalysis.mock.calls[0][3]).toMatchObject({ rubricId: 3 });
  });

  it("saves nothing without documents or when the AI fails", async () => {
    mocks.getDocuments.mockResolvedValue([]);
    expect((await runScoring({}, form())).error).toMatch(/PDFs/);
    mocks.getDocuments.mockResolvedValue([doc]);
    mocks.score.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await runScoring({}, form())).error).toMatch(/nothing was saved/);
    expect(mocks.saveAnalysis).not.toHaveBeenCalled();
  });
});

describe("runIdeas", () => {
  const form = new FormData();
  form.set("dealId", "7");
  beforeEach(() => {
    mocks.getDeal.mockResolvedValue({ id: 7, facts: parseFormC(xml) });
    mocks.getDocuments.mockResolvedValue([doc]);
    mocks.runs.mockResolvedValue([]);
    mocks.ideas.mockResolvedValue({ alternatives: [], questions: [], removed: 0, model: "m" });
  });

  it("saves the suggestions, with or without a charter or scores", async () => {
    expect(await runIdeas({}, form)).toEqual({});
    expect(mocks.ideas.mock.calls[0][0]).toMatchObject({ securityType: "Revenue Share Agreement", charter: undefined });
    expect(mocks.saveIdeas).toHaveBeenCalledWith(7, "tester", "m", { alternatives: [], questions: [], removed: 0 });
  });

  it("saves nothing when the AI fails", async () => {
    mocks.ideas.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await runIdeas({}, form)).error).toMatch(/nothing was saved/);
    expect(mocks.saveIdeas).not.toHaveBeenCalled();
  });
});
