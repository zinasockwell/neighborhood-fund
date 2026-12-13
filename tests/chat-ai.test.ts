import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/config/questions";
import { SOURCES } from "@/config/sources";
import { readClassification, readMessage, type Raw } from "@/lib/chat-ai";

const q = (id: string) => QUESTIONS.find((x) => x.id === id)!;
type Over = Partial<Omit<Raw, "answer">> & { answer?: Partial<Raw["answer"]> };
const raw = (over: Over = {}): Raw => ({
  other: null,
  isTextAnswer: false,
  addsNuance: false,
  hasQuestion: false,
  sourceIds: [],
  ...over,
  answer: { single: null, ranking: null, selected: null, ...over.answer },
});

describe("readClassification", () => {
  it("accepts a valid option and drops an invented one", () => {
    expect(readClassification(q("horizon"), "a few years", raw({ answer: { single: "2–5 years" } })).answer).toBe("2–5 years");
    expect(readClassification(q("horizon"), "a decade", raw({ answer: { single: "10 years" } })).answer).toBeUndefined();
  });

  it("checks rankings are complete", () => {
    const items = (q("goals") as { items: string[] }).items;
    expect(readClassification(q("goals"), "m", raw({ answer: { ranking: items } })).answer).toEqual(items);
    expect(readClassification(q("goals"), "m", raw({ answer: { ranking: items.slice(0, 2) } })).answer).toBeUndefined();
  });

  it("keeps a write-in only if it is in the person's own words", () => {
    const ok = readClassification(q("sectors"), "Retail, and bookshops!", raw({ answer: { selected: ["Retail"] }, other: "bookshops" }));
    expect(ok.answer).toEqual({ selected: ["Retail"], other: "bookshops" });
    const made = readClassification(q("sectors"), "Retail", raw({ answer: { selected: ["Retail"] }, other: "casinos" }));
    expect(made.answer).toEqual({ selected: ["Retail"] });
  });

  it("uses the person's exact words for a free-text answer, never the AI's", () => {
    const r = readClassification(q("anything_else"), "  I'd go higher for founders I know ", raw({ isTextAnswer: true }));
    expect(r.answer).toBe("I'd go higher for founders I know");
    expect(readClassification(q("anything_else"), "what is equity?", raw({ isTextAnswer: true, hasQuestion: true })).answer).toBeUndefined();
  });

  it("offers only sources from our list, at most three", () => {
    const ids = [SOURCES[0].id, "made-up", SOURCES[1].id, SOURCES[2].id, SOURCES[3].id, SOURCES[0].id];
    const r = readClassification(q("horizon"), "what is a return?", raw({ hasQuestion: true, sourceIds: ids }));
    expect(r.sources.map((s) => s.id)).toEqual([SOURCES[0].id, SOURCES[1].id, SOURCES[2].id]);
    expect(readClassification(q("horizon"), "x", raw({ hasQuestion: false, sourceIds: ids })).sources).toEqual([]);
  });
});

describe("sources list", () => {
  it("has unique ids and https links", () => {
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(SOURCES.length);
    for (const s of SOURCES) expect(s.url).toMatch(/^https:\/\//);
  });
});

describe("readMessage", () => {
  it("asks the AI with the sources list and the message, and reads its answer", async () => {
    let sent = "";
    const client = {
      chat: {
        completions: {
          create: async (req: { messages: { content: string }[] }) => {
            sent = req.messages[1].content;
            return { choices: [{ message: { content: JSON.stringify(raw({ answer: { single: "5+ years" }, addsNuance: true })) } }] };
          },
        },
      },
    };
    const out = await readMessage(q("horizon"), "five or more, honestly", { client: client as never, model: "m" });
    expect(out).toMatchObject({ answer: "5+ years", addsNuance: true, hasQuestion: false });
    expect(sent).toContain("CURRENT QUESTION: How long can your money be tied up?");
    expect(sent).toContain(SOURCES[0].id);
    expect(sent).toContain("MESSAGE: five or more, honestly");
  });
});
