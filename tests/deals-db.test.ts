import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { readFileSync } from "node:fs";
import { getLatestIdeas, listAnalyses, saveAnalysis, saveIdeas } from "@/lib/analyses";
import { db, ensureSchema } from "@/lib/db";
import { getDeal, getDocuments, saveDeal, saveDocument } from "@/lib/deals";
import { parseFormC } from "@/lib/formc";

const PREFIX = "__test_deal_";
const facts = { ...parseFormC(readFileSync(new URL("./fixtures/form-c.xml", import.meta.url), "utf8")), cik: `${PREFIX}1` };
const page = (text: string) => ({ text, method: "text" as const, confidence: null });

// Documents are removed along with their deal.
async function cleanUp() {
  await db()`DELETE FROM deals WHERE starts_with(cik, ${PREFIX})`;
}

describe.skipIf(!process.env.DATABASE_URL)("deals in the database", () => {
  beforeAll(async () => {
    await ensureSchema();
    await cleanUp();
  });
  afterAll(cleanUp);

  it("keeps one deal per company and its documents in page order", async () => {
    const id = await saveDeal("tester", facts);
    await saveDocument(id, { name: "document_10.pdf", pages: [page("ten")] });
    await saveDocument(id, { name: "document_2.pdf", pages: [page("old")] });
    await saveDocument(id, { name: "document_2.pdf", pages: [page("one"), page("two")] });

    expect(await saveDeal("tester", { ...facts, targetAmount: 60000 })).toBe(id);
    expect((await getDeal(id))?.facts.targetAmount).toBe(60000);

    const docs = await getDocuments(id);
    expect(docs.map((d) => d.name)).toEqual(["document_2.pdf", "document_10.pdf"]);
    expect(docs[0].pages.map((p) => p.text)).toEqual(["one", "two"]);
  });

  it("keeps every scoring run, newest first", async () => {
    const id = await saveDeal("tester", facts);
    const run = { rubricId: null, pagesTotal: 2, screens: [], criteria: [], droppedQuotes: 0 };
    await saveAnalysis(id, "tester", "m", run);
    await saveAnalysis(id, "tester", "m", { ...run, droppedQuotes: 1 });
    expect((await listAnalyses(id)).map((r) => r.content.droppedQuotes)).toEqual([1, 0]);
  });

  it("returns the newest suggestions", async () => {
    const id = await saveDeal("tester", facts);
    expect(await getLatestIdeas(id)).toBeUndefined();
    await saveIdeas(id, "tester", "m", { alternatives: [], questions: [], removed: 1 });
    await saveIdeas(id, "tester", "m", { alternatives: [], questions: [], removed: 2 });
    expect((await getLatestIdeas(id))?.content.removed).toBe(2);
  });
});
