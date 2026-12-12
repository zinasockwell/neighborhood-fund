import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { db, ensureSchema } from "@/lib/db";
import { saveDeal } from "@/lib/deals";
import { addNote, addView, getAllDecisionRecords, getDecisionRecord } from "@/lib/decisions";
import { parseFormC } from "@/lib/formc";

const PREFIX = "__test_decision_";
const facts = { ...parseFormC(readFileSync(new URL("./fixtures/form-c.xml", import.meta.url), "utf8")), cik: `${PREFIX}1` };
const cleanUp = async () => void (await db()`DELETE FROM deals WHERE starts_with(cik, ${PREFIX})`);

describe.skipIf(!process.env.DATABASE_URL)("decision log in the database", () => {
  beforeAll(async () => {
    await ensureSchema();
    await cleanUp();
  });
  afterAll(cleanUp);

  it("keeps every view and note, never overwriting", async () => {
    const id = await saveDeal("tester", facts);
    await addView(id, "zina", { stance: "unsure", reason: "Need more", amount: null });
    await addView(id, "zina", { stance: "invest", reason: "Convinced", amount: 250 });
    await addView(id, "malek", { stance: "pass", reason: "Too early", amount: null });
    await addNote(id, "zina", { outcome: "revisit", summary: "Wait for numbers", dissent: "" });
    await addNote(id, "malek", { outcome: "pass", summary: "Group passes", dissent: "Zina disagreed" });

    const record = await getDecisionRecord(id);
    expect(record.views.map((v) => [v.memberId, v.stance])).toEqual([
      ["zina", "unsure"],
      ["zina", "invest"],
      ["malek", "pass"],
    ]);
    expect(record.views[1].amount).toBe(250);
    expect(record.notes.map((n) => n.outcome)).toEqual(["pass", "revisit"]);

    const all = await getAllDecisionRecords();
    expect(all.get(id)?.views).toHaveLength(3);
  });
});
