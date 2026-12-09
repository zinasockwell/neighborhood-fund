import { describe, expect, it } from "vitest";
import { FIXED_AGENDA_ITEMS } from "@/config/agenda";
import { agendaItems } from "@/lib/summaries";
import { generateAgenda } from "@/lib/summary-ai";
import { analyze } from "@/lib/analysis";
import { parseAnswers } from "@/lib/answers";
import { dummyForm } from "./helpers/dummy";

const aiItem = { title: "Investment horizon", question: "How long?", whyItMatters: "x", basedOn: ["horizon"] };

describe("fixed agenda items", () => {
  it("puts the Khan Academy item first, ahead of the AI's items", () => {
    const items = agendaItems([aiItem]);
    expect(items[0]).toBe(FIXED_AGENDA_ITEMS[0]);
    expect(items[0].question).toMatch(/Khan Academy/);
    expect(items.at(-1)).toBe(aiItem);
  });

  it("adds it even when the AI drafted nothing, and never twice", () => {
    expect(agendaItems([])).toEqual(FIXED_AGENDA_ITEMS);
    expect(agendaItems(agendaItems([aiItem]))).toHaveLength(2);
  });
});

describe("the AI request", () => {
  it("no longer asks for 'explain first' topics or names any deal structure as an example", async () => {
    const analysis = analyze([0, 1, 2, 3].map((v) => parseAnswers(dummyForm(v)).answers));
    let request: { response_format: { json_schema: { schema: { required: string[] } } }; messages: unknown } | undefined;
    const client = {
      chat: {
        completions: {
          create: async (r: typeof request) => {
            request = r;
            return { choices: [{ message: { content: JSON.stringify({ agenda: [], quotes: [] }) } }] };
          },
        },
      },
    } as never;
    await generateAgenda(analysis, ["Zina"], { client });
    expect(request!.response_format.json_schema.schema.required).toEqual(["agenda", "quotes"]);
    const sent = JSON.stringify(request!.messages);
    expect(sent).not.toMatch(/explainFirst|revenue-share|revenue share/i);
  });
});
