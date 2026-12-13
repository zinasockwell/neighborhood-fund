import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { parseAnswers } from "@/lib/answers";
import { addNote, deleteNote, finishDraft, getWorkingAnswers, listNotes, saveDraftAnswer, startOverDraft } from "@/lib/chat-store";
import { db, ensureSchema } from "@/lib/db";
import { getAnswers, listVersions } from "@/lib/questionnaire";
import { dummyForm } from "./helpers/dummy";

const PREFIX = "__test_chat_";
const A = `${PREFIX}a__`;
const B = `${PREFIX}b__`;

async function cleanUp() {
  const sql = db();
  await sql`DELETE FROM questionnaire_responses WHERE starts_with(member_id, ${PREFIX})`;
  await sql`DELETE FROM questionnaire_drafts WHERE starts_with(member_id, ${PREFIX})`;
  await sql`DELETE FROM questionnaire_notes WHERE starts_with(member_id, ${PREFIX})`;
  await sql`DELETE FROM questionnaire_versions WHERE starts_with(member_id, ${PREFIX})`;
}

describe.skipIf(!process.env.DATABASE_URL)("chat storage", () => {
  beforeAll(async () => {
    await ensureSchema();
    await cleanUp();
  });
  afterAll(cleanUp);

  it("keeps a draft apart from finished answers until the member finishes", async () => {
    const full = parseAnswers(dummyForm(0)).answers;
    await finishDraft(A, full); // a first, finished questionnaire
    expect((await getWorkingAnswers(A)).horizon).toBe(full.horizon);

    await saveDraftAnswer(A, "horizon", "Under 2 years"); // revisiting: draft starts from the finished answers
    expect((await getWorkingAnswers(A)).horizon).toBe("Under 2 years");
    expect((await getWorkingAnswers(A)).goals).toEqual(full.goals);
    expect((await getAnswers(A))?.horizon).toBe(full.horizon); // what the group summary sees has not changed

    await finishDraft(A, await getWorkingAnswers(A));
    expect((await getAnswers(A))?.horizon).toBe("Under 2 years");
    expect((await getWorkingAnswers(A)).horizon).toBe("Under 2 years");
  });

  it("starts empty for a new member", async () => {
    expect(await getWorkingAnswers(B)).toEqual({});
  });

  it("keeps notes private to their member", async () => {
    await addNote(A, "horizon", "comment", "mine");
    await addNote(B, null, "question", "theirs");
    const mine = await listNotes(A);
    expect(mine.map((n) => n.text)).toEqual(["mine"]);

    await deleteNote(B, mine[0].id); // someone else cannot remove it
    expect(await listNotes(A)).toHaveLength(1);
    await deleteNote(A, mine[0].id);
    expect(await listNotes(A)).toEqual([]);
    expect(await listNotes(B)).toHaveLength(1);
  });

  it("keeps every saved pass, including answers saved before history existed", async () => {
    const C = `${PREFIX}c__`;
    const first = parseAnswers(dummyForm(0)).answers;
    const second = { ...first, horizon: "5+ years" }; // the first pass has "Under 2 years"
    // An answer set saved the old way, with no history entry.
    await db()`INSERT INTO questionnaire_responses (member_id, answers) VALUES (${C}, ${JSON.stringify(first)}::jsonb)`;

    await finishDraft(C, second);
    await finishDraft(C, second); // saving again with no changes adds nothing
    const versions = await listVersions(C);
    expect(versions.map((v) => v.answers.horizon)).toEqual(["Under 2 years", "5+ years"]);
    expect((await getAnswers(C))?.horizon).toBe("5+ years");
  });

  it("starting over empties the draft but leaves the saved answers alone", async () => {
    const D = `${PREFIX}d__`;
    const saved = parseAnswers(dummyForm(1)).answers;
    await finishDraft(D, saved);
    await startOverDraft(D);
    expect(await getWorkingAnswers(D)).toEqual({});
    expect(await getAnswers(D)).toEqual(saved);
    expect(await listVersions(D)).toHaveLength(1);
  });
});
