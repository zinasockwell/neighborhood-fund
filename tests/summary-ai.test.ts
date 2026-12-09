import { describe, expect, it, vi } from "vitest";
import { analyze, type Analysis } from "@/lib/analysis";
import { parseAnswers } from "@/lib/answers";
import { cleanAgenda, DEFAULT_MODEL, generateAgenda, type Agenda } from "@/lib/summary-ai";
import { dummyForm } from "./helpers/dummy";

const NAMES = ["Zina", "Malek", "Jeremy", "Costis"];

function dummyAnalysis(): Analysis {
  const members = [0, 1, 2, 3].map((v) =>
    parseAnswers(
      dummyForm(v, {
        anything_else: v === 0 ? "I want to learn how this works" : v === 1 ? "Local jobs matter most to me" : "",
      }),
    ).answers,
  );
  return analyze(members, { rng: () => 0 });
}

const goodAgenda: Agenda = {
  agenda: [
    {
      title: "How long can money be tied up?",
      question: "What is the longest we will wait for a return?",
      whyItMatters: "Time horizons differ a lot.",
      basedOn: ["horizon"],
    },
  ],
  quotes: ["Local jobs matter most to me"],
};

describe("cleanAgenda (checks the AI's answer before anyone sees it)", () => {
  const analysis = dummyAnalysis();

  it("keeps a clean answer unchanged", () => {
    const { agenda, warnings } = cleanAgenda(goodAgenda, analysis, NAMES);
    expect(agenda).toEqual(goodAgenda);
    expect(warnings).toEqual([]);
  });

  it("drops a quote that isn't word-for-word in anyone's answers", () => {
    const raw = { ...goodAgenda, quotes: ["Local jobs matter most to me", "I secretly love crypto"] };
    const { agenda, warnings } = cleanAgenda(raw, analysis, NAMES);
    expect(agenda.quotes).toEqual(["Local jobs matter most to me"]);
    expect(warnings.join(" ")).toMatch(/word-for-word/);
  });

  it("accepts a quote that is part of a longer answer, and strips quote marks", () => {
    const raw = { ...goodAgenda, quotes: ["“learn how this works”"] };
    expect(cleanAgenda(raw, analysis, NAMES).agenda.quotes).toEqual(["learn how this works"]);
  });

  it("drops duplicate quotes and caps the list at five", () => {
    const many = Array.from({ length: 9 }, () => "Local jobs matter most to me");
    expect(cleanAgenda({ ...goodAgenda, quotes: many }, analysis, NAMES).agenda.quotes).toHaveLength(1);
  });

  it("drops an agenda item that names a member", () => {
    const raw: Agenda = {
      ...goodAgenda,
      agenda: [{ ...goodAgenda.agenda[0], whyItMatters: "Malek wants a shorter horizon." }],
    };
    const { agenda, warnings } = cleanAgenda(raw, analysis, NAMES);
    expect(agenda.agenda).toHaveLength(0);
    expect(warnings[0]).toMatch(/names a member/);
  });

  it("drops an item that counts people", () => {
    for (const phrase of ["Three of you want a short horizon.", "Two people disagree.", "1 member is unsure."]) {
      const raw: Agenda = { ...goodAgenda, agenda: [{ ...goodAgenda.agenda[0], whyItMatters: phrase }] };
      expect(cleanAgenda(raw, analysis, NAMES).agenda.agenda, phrase).toHaveLength(0);
    }
  });

  it("does not mistake ordinary text for counting", () => {
    const raw: Agenda = {
      ...goodAgenda,
      agenda: [{ ...goodAgenda.agenda[0], whyItMatters: "Decide on a 2–5 year horizon, one step at a time." }],
    };
    expect(cleanAgenda(raw, analysis, NAMES).agenda.agenda).toHaveLength(1);
  });

  it("removes question ids that don't exist", () => {
    const raw: Agenda = { ...goodAgenda, agenda: [{ ...goodAgenda.agenda[0], basedOn: ["horizon", "made_up"] }] };
    expect(cleanAgenda(raw, analysis, NAMES).agenda.agenda[0].basedOn).toEqual(["horizon"]);
  });
});

describe("generateAgenda", () => {
  const analysis = dummyAnalysis();
  const reply = (content: unknown) => ({ choices: [{ message: { content } }] });
  const fakeClient = (response: unknown) => {
    const create = vi.fn().mockResolvedValue(response);
    return { create, client: { chat: { completions: { create } } } as never };
  };

  it("asks the allowed model for strict JSON and sends no names", async () => {
    const { create, client } = fakeClient(reply(JSON.stringify(goodAgenda)));
    const result = await generateAgenda(analysis, NAMES, { client });
    expect(result.agenda.agenda).toHaveLength(1);

    const request = create.mock.calls[0][0];
    expect(request.model).toBe(DEFAULT_MODEL);
    expect(request.response_format.type).toBe("json_schema");
    expect(request.response_format.json_schema.strict).toBe(true);
    const sent = JSON.stringify(request.messages);
    for (const name of NAMES) expect(sent).not.toContain(name);
    expect(sent).toContain("Local jobs matter most to me"); // free text is sent, without names
  });

  it("never sends the tallies or any counts to the AI", async () => {
    const withTally = dummyAnalysis();
    expect(withTally.findings.every((f) => f.tally)).toBe(true); // they exist in the analysis...
    const { create, client } = fakeClient(reply(JSON.stringify(goodAgenda)));
    await generateAgenda(withTally, NAMES, { client });
    const sent = JSON.stringify(create.mock.calls[0][0].messages);
    expect(sent).not.toMatch(/tally|"count"|\d+ of \d+/); // ...but never go to the AI
  });

  it("explains the endpoint's bare-string refusal instead of crashing mysteriously", async () => {
    const { client } = fakeClient("Model not allowed");
    await expect(generateAgenda(analysis, NAMES, { client })).rejects.toThrow(/Model not allowed/);
  });

  it("rejects an answer that isn't valid JSON", async () => {
    const { client } = fakeClient(reply("Sure! Here is your agenda"));
    await expect(generateAgenda(analysis, NAMES, { client })).rejects.toThrow(/expected format/);
  });

  it("rejects an answer with the wrong shape", async () => {
    const { client } = fakeClient(reply(JSON.stringify({ agenda: "nope" })));
    await expect(generateAgenda(analysis, NAMES, { client })).rejects.toThrow(/expected format/);
  });
});
