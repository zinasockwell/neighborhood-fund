import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { emptyCharter } from "@/lib/charter";
import { getCharter, listCharterVersions, saveCharter } from "@/lib/charters";
import { db, ensureSchema } from "@/lib/db";
import type { Rubric } from "@/lib/rubric";
import { activateRubric, getActiveRubric, getRubric, listRubrics, saveRubric } from "@/lib/rubrics";

// Writes to the real Neon database using clearly fake member ids
// ("__test_charter_...") that are deleted before and after. Never touches the
// group's real charters or rubrics. Skipped when DATABASE_URL isn't available.
const hasDb = Boolean(process.env.DATABASE_URL);
const PREFIX = "__test_charter_";
const A = `${PREFIX}a__`;
const B = `${PREFIX}b__`;

async function cleanUp() {
  await db()`DELETE FROM charters WHERE starts_with(created_by, ${PREFIX})`;
  await db()`DELETE FROM rubrics WHERE starts_with(created_by, ${PREFIX})`;
}

const rubric: Rubric = {
  hardScreens: [{ name: "Local", rule: "Walking distance", basis: "walking distance" }],
  criteria: [
    { name: "Risk", description: "d", weight: 100, low: "l", mid: "m", high: "h", lookIn: "Risk factors", basis: "lose it all" },
  ],
  founderQuestions: [{ question: "Who covers losses?", basis: "lose it all" }],
};

describe.skipIf(!hasDb)("charter and rubric storage (Neon)", () => {
  // Activation changes which rubric is "active", so only test it when no REAL
  // rubric is active; otherwise it would switch off the group's real one.
  let realActiveExists = true;

  beforeAll(async () => {
    await ensureSchema();
    await cleanUp();
    const rows = await db()`SELECT count(*)::int AS n FROM rubrics WHERE is_active`;
    realActiveExists = Number(rows[0].n) > 0;
  });
  afterAll(cleanUp);

  it("saves each charter as a new version and reads it back unchanged", async () => {
    const first = { ...emptyCharter(), mission: "Back local shops", decisions: [{ title: "Horizon", question: "How long?", decision: "5 years" }] };
    const second = { ...first, mission: "Back local shops and learn together" };
    const id1 = await saveCharter(A, first);
    const id2 = await saveCharter(B, second);
    expect(id2).toBeGreaterThan(id1);

    expect((await getCharter(id1))?.content).toEqual(first); // the old version is still there
    const latest = await getCharter(id2);
    expect(latest).toMatchObject({ id: id2, createdBy: B, content: second });
    expect(Number.isNaN(Date.parse(latest!.createdAt))).toBe(false);

    const ids = (await listCharterVersions()).map((v) => v.id);
    expect(ids.indexOf(id2)).toBeLessThan(ids.indexOf(id1)); // newest first
  });

  it("returns nothing for a charter that doesn't exist", async () => {
    expect(await getCharter(-1)).toBeUndefined();
  });

  it("saves a rubric with its source, feedback and charter, and reads it back", async () => {
    const charterId = await saveCharter(A, emptyCharter());
    const id = await saveRubric({ createdBy: A, charterId, source: "ai", feedback: "weigh learning more", model: "gpt-4o-mini", content: rubric });
    const saved = await getRubric(id);
    expect(saved).toMatchObject({ id, createdBy: A, charterId, source: "ai", feedback: "weigh learning more", model: "gpt-4o-mini", isActive: false });
    expect(saved?.content).toEqual(rubric);

    const edit = await saveRubric({ createdBy: B, charterId, source: "edit", content: rubric });
    expect(await getRubric(edit)).toMatchObject({ source: "edit", feedback: undefined, model: undefined });

    const listed = (await listRubrics()).filter((r) => r.createdBy.startsWith(PREFIX));
    expect(listed.length).toBeGreaterThanOrEqual(2);
    expect(listed[0]).not.toHaveProperty("content");
  });

  it("keeps exactly one rubric active, and an unknown id changes nothing", async (ctx) => {
    if (realActiveExists) ctx.skip();
    const charterId = await saveCharter(A, emptyCharter());
    const r1 = await saveRubric({ createdBy: A, charterId, source: "ai", content: rubric });
    const r2 = await saveRubric({ createdBy: A, charterId, source: "edit", content: rubric });

    expect(await activateRubric(r1)).toBe(true);
    expect((await getActiveRubric())?.id).toBe(r1);

    expect(await activateRubric(r2)).toBe(true);
    expect((await getActiveRubric())?.id).toBe(r2);
    const active = await db()`SELECT count(*)::int AS n FROM rubrics WHERE is_active`;
    expect(Number(active[0].n)).toBe(1);

    expect(await activateRubric(-1)).toBe(false); // unknown id: r2 stays active
    expect((await getActiveRubric())?.id).toBe(r2);
  });
});
