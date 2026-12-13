import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseAnswers } from "@/lib/answers";
import { db, ensureSchema } from "@/lib/db";
import { getAnswers, saveAnswers, submittedMemberIds } from "@/lib/questionnaire";
import { dummyForm } from "./helpers/dummy";

// These tests write to the real Neon database, using clearly fake member ids
// ("__test_db_...") that are deleted before and after. Each test file uses its
// own prefix because Vitest runs files in parallel; a shared cleanup pattern
// would delete another file's test rows mid-run. They never touch real
// members' answers. Skipped when DATABASE_URL isn't available.
const hasDb = Boolean(process.env.DATABASE_URL);
const PREFIX = "__test_db_";
const A = `${PREFIX}a__`;
const B = `${PREFIX}b__`;

async function cleanUp() {
  await db()`DELETE FROM questionnaire_responses WHERE starts_with(member_id, ${PREFIX})`;
  await db()`DELETE FROM questionnaire_versions WHERE starts_with(member_id, ${PREFIX})`;
}

describe.skipIf(!hasDb)("questionnaire storage (Neon)", () => {
  beforeAll(async () => {
    await ensureSchema();
    await cleanUp();
  });
  afterAll(cleanUp);

  it("saves dummy answers and reads them back unchanged", async () => {
    const { answers } = parseAnswers(dummyForm(0));
    await saveAnswers(A, answers);
    expect(await getAnswers(A)).toEqual(answers);
  });

  it("updating replaces the old answers instead of adding a second row", async () => {
    const first = parseAnswers(dummyForm(0)).answers;
    const second = parseAnswers(dummyForm(2)).answers;
    await saveAnswers(A, first);
    await saveAnswers(A, second);
    expect(await getAnswers(A)).toEqual(second);
    const rows = await db()`SELECT count(*)::int AS n FROM questionnaire_responses WHERE member_id = ${A}`;
    expect(rows[0].n).toBe(1);
  });

  it("keeps members' answers separate (privacy)", async () => {
    const a = parseAnswers(dummyForm(0)).answers;
    const b = parseAnswers(dummyForm(1)).answers;
    await saveAnswers(A, a);
    await saveAnswers(B, b);
    expect(await getAnswers(A)).toEqual(a);
    expect(await getAnswers(B)).toEqual(b);
    expect(await getAnswers(A)).not.toEqual(await getAnswers(B));
  });

  it("returns nothing for a member who hasn't answered", async () => {
    expect(await getAnswers(`${PREFIX}nobody__`)).toBeUndefined();
  });

  it("lists who has answered, without exposing answers", async () => {
    await saveAnswers(A, parseAnswers(dummyForm(0)).answers);
    await saveAnswers(B, parseAnswers(dummyForm(1)).answers);
    const ids = await submittedMemberIds();
    expect(ids.has(A)).toBe(true);
    expect(ids.has(B)).toBe(true);
    expect(ids.has(`${PREFIX}nobody__`)).toBe(false);
    expect(ids).toBeInstanceOf(Set); // ids only, never answer contents
  });
});
