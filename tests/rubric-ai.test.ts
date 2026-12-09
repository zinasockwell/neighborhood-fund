import { describe, expect, it, vi } from "vitest";
import type { CharterContent } from "@/lib/charter";
import type { Rubric } from "@/lib/rubric";
import { generateRubric } from "@/lib/rubric-ai";

const charter: CharterContent = {
  mission: "Back neighborhood businesses",
  thesis: "Established, profitable local shops are better bets than startups.",
  groundRules: "No alcohol, cannabis or national chains.",
  riskTolerance: "We can accept losing the whole amount on any one deal.",
  decisions: [],
};

const crit = (name: string, weight: number, basis: string) => ({
  name, description: "d", weight, low: "l", mid: "m", high: "h", lookIn: "Financial statements" as const, basis,
});
const draft: Rubric = {
  hardScreens: [{ name: "Chains", rule: "No chains", basis: "No alcohol, cannabis or national chains." }],
  criteria: [
    crit("Established", 3, "Established, profitable local shops are better bets than startups."),
    crit("Invented", 1, "Growth above everything"),
  ],
  founderQuestions: [],
};

const reply = (content: unknown) => ({ choices: [{ message: { content } }] });
const fake = (response: unknown) => {
  const create = vi.fn().mockResolvedValue(response);
  return { create, client: { chat: { completions: { create } } } as never };
};

describe("generateRubric", () => {
  it("asks the allowed model for strict JSON, sending the charter text", async () => {
    const { create, client } = fake(reply(JSON.stringify(draft)));
    await generateRubric(charter, { client });
    const req = create.mock.calls[0][0];
    expect(req.model).toBe("gpt-4o-mini");
    expect(req.response_format.json_schema.strict).toBe(true);
    const sent = JSON.stringify(req.messages);
    expect(sent).toContain("No alcohol, cannabis or national chains.");
    expect(sent).toContain("Form C");
  });

  it("removes anything that doesn't quote the charter, and rescales the weights", async () => {
    const { client } = fake(reply(JSON.stringify(draft)));
    const { rubric, warnings } = await generateRubric(charter, { client });
    expect(rubric.criteria.map((c) => c.name)).toEqual(["Established"]);
    expect(rubric.criteria[0].weight).toBe(100);
    expect(warnings.join(" ")).toMatch(/Invented/);
  });

  it("includes the previous draft and the group's feedback when revising", async () => {
    const { create, client } = fake(reply(JSON.stringify(draft)));
    await generateRubric(charter, { client, previous: draft, feedback: "weigh learning more" });
    const user = create.mock.calls[0][0].messages[1].content as string;
    expect(user).toContain("PREVIOUS DRAFT");
    expect(user).toContain("Established");
    expect(user).toContain("weigh learning more");
  });

  it("fails with a clear message if no criterion survives the charter check", async () => {
    const ungrounded = { ...draft, criteria: [crit("Invented", 1, "Growth above everything")] };
    const { client } = fake(reply(JSON.stringify(ungrounded)));
    await expect(generateRubric(charter, { client })).rejects.toThrow(/point back to the charter/);
  });

  it("explains the endpoint's bare-string refusal, and rejects malformed answers", async () => {
    await expect(generateRubric(charter, { client: fake("Model not allowed").client })).rejects.toThrow(/Model not allowed/);
    await expect(generateRubric(charter, { client: fake(reply("not json")).client })).rejects.toThrow(/expected format/);
    await expect(generateRubric(charter, { client: fake(reply(JSON.stringify({ criteria: 5 }))).client })).rejects.toThrow(/expected format/);
  });
});
