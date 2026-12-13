import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseAnswers } from "@/lib/answers";
import { SOURCES } from "@/config/sources";
import { dummyForm } from "./helpers/dummy";

const mocks = vi.hoisted(() => ({
  member: undefined as { id: string; name: string } | undefined,
  saveDraftAnswer: vi.fn(),
  addNote: vi.fn(),
  getWorkingAnswers: vi.fn(),
  finishDraft: vi.fn(),
  readMessage: vi.fn(),
  startOverDraft: vi.fn(),
}));
vi.mock("@/lib/member", () => ({ getCurrentMember: async () => mocks.member }));
vi.mock("@/lib/chat-store", () => ({
  saveDraftAnswer: mocks.saveDraftAnswer,
  addNote: mocks.addNote,
  getWorkingAnswers: mocks.getWorkingAnswers,
  finishDraft: mocks.finishDraft,
  startOverDraft: mocks.startOverDraft,
}));
vi.mock("@/lib/chat-ai", () => ({ readMessage: mocks.readMessage }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { finishQuestionnaire, saveQuestionNote, sendMessage, startOver, tapAnswer } from "@/app/questionnaire/chat-actions";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.member = { id: "malek", name: "Malek" };
});

describe("tapAnswer", () => {
  it("saves a valid answer under the signed-in member", async () => {
    expect(await tapAnswer("horizon", "2–5 years")).toEqual({ ok: true, saved: { questionId: "horizon", value: "2–5 years" } });
    expect(mocks.saveDraftAnswer).toHaveBeenCalledWith("malek", "horizon", "2–5 years");
  });

  it("refuses invalid answers, unknown questions and signed-out users", async () => {
    expect((await tapAnswer("horizon", "forever")).ok).toBe(false);
    expect((await tapAnswer("nope", "x")).ok).toBe(false);
    mocks.member = undefined;
    expect((await tapAnswer("horizon", "2–5 years")).ok).toBe(false);
    expect(mocks.saveDraftAnswer).not.toHaveBeenCalled();
  });
});

describe("sendMessage", () => {
  it("saves a recognized answer, and keeps the person's own words as a comment when they add nuance", async () => {
    mocks.readMessage.mockResolvedValue({ answer: "5+ years", addsNuance: true, hasQuestion: false, sources: [] });
    const res = await sendMessage("horizon", "5+, but shorter if it's a founder I know");
    expect(res).toMatchObject({ ok: true, saved: { questionId: "horizon", value: "5+ years" }, commentSaved: true });
    expect(mocks.addNote).toHaveBeenCalledWith("malek", "horizon", "comment", "5+, but shorter if it's a founder I know");
  });

  it("points a question to sources and saves nothing", async () => {
    mocks.readMessage.mockResolvedValue({ addsNuance: false, hasQuestion: true, sources: [SOURCES[0]] });
    const res = await sendMessage("horizon", "what is a normal return?");
    expect(res).toMatchObject({ ok: true, commentSaved: false, asked: { text: "what is a normal return?", sources: [SOURCES[0]] } });
    expect(mocks.saveDraftAnswer).not.toHaveBeenCalled();
    expect(mocks.addNote).not.toHaveBeenCalled();
  });

  it("does not duplicate a free-text answer as a comment", async () => {
    mocks.readMessage.mockResolvedValue({ answer: "I like bakeries", addsNuance: true, hasQuestion: false, sources: [] });
    const res = await sendMessage("anything_else", "I like bakeries");
    expect(res).toMatchObject({ ok: true, commentSaved: false });
    expect(mocks.addNote).not.toHaveBeenCalled();
  });

  it("says so when the AI fails, and rejects empty or overlong messages", async () => {
    mocks.readMessage.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect(await sendMessage("horizon", "hi")).toMatchObject({ ok: false, error: expect.stringMatching(/tap an answer/) });
    expect((await sendMessage("horizon", "   ")).ok).toBe(false);
    expect((await sendMessage("horizon", "x".repeat(1501))).ok).toBe(false);
    expect((await sendMessage("nope", "hi")).ok).toBe(false);
  });
});

describe("saveQuestionNote", () => {
  it("keeps a question as a note for the signed-in member only", async () => {
    expect(await saveQuestionNote("horizon", "How do stages work?")).toEqual({ ok: true });
    expect(mocks.addNote).toHaveBeenCalledWith("malek", "horizon", "question", "How do stages work?");
    mocks.member = undefined;
    expect(await saveQuestionNote("horizon", "x")).toEqual({ ok: false });
  });
});

describe("finishQuestionnaire", () => {
  it("saves only a complete set of answers", async () => {
    const full = parseAnswers(dummyForm(0)).answers;
    mocks.getWorkingAnswers.mockResolvedValue({ goals: full.goals });
    expect((await finishQuestionnaire()).ok).toBe(false);
    expect(mocks.finishDraft).not.toHaveBeenCalled();
    mocks.getWorkingAnswers.mockResolvedValue(full);
    expect(await finishQuestionnaire()).toEqual({ ok: true });
    expect(mocks.finishDraft).toHaveBeenCalledWith("malek", full);
  });
});

describe("startOver", () => {
  it("empties only the signed-in member's draft", async () => {
    expect(await startOver()).toEqual({ ok: true });
    expect(mocks.startOverDraft).toHaveBeenCalledWith("malek");
    mocks.member = undefined;
    expect(await startOver()).toEqual({ ok: false });
    expect(mocks.startOverDraft).toHaveBeenCalledTimes(1);
  });
});
