import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { getAnswers } from "@/lib/questionnaire";
import { dummyForm } from "./helpers/dummy";

// Stand-ins for the parts that only exist inside a running Next.js request:
// who is signed in (a cookie), and cache refreshing.
const signedIn = vi.hoisted(() => ({ member: undefined as { id: string; name: string } | undefined }));
vi.mock("@/lib/member", () => ({ getCurrentMember: async () => signedIn.member }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("server-only", () => ({}));

import { submitQuestionnaire } from "@/app/questionnaire/actions";

const hasDb = Boolean(process.env.DATABASE_URL);
const PREFIX = "__test_action_"; // own prefix: Vitest runs files in parallel
const ME = { id: `${PREFIX}me__`, name: "Test Me" };
const OTHER = `${PREFIX}other__`;

async function cleanUp() {
  await db()`DELETE FROM questionnaire_responses WHERE starts_with(member_id, ${PREFIX})`;
  await db()`DELETE FROM questionnaire_versions WHERE starts_with(member_id, ${PREFIX})`;
}

describe("submitQuestionnaire (the form's save action)", () => {
  beforeEach(() => {
    signedIn.member = ME;
  });

  it("refuses when nobody has picked a name", async () => {
    signedIn.member = undefined;
    const result = await submitQuestionnaire({}, dummyForm(0));
    expect(result.failed).toMatch(/pick your name/i);
    expect(result.saved).toBeUndefined();
  });

  it("returns errors and saves nothing for an incomplete form", async () => {
    const result = await submitQuestionnaire({}, new FormData());
    expect(result.errors).toBeDefined();
    expect(Object.keys(result.errors!).length).toBeGreaterThan(0);
    expect(result.saved).toBeUndefined();
  });

  describe.skipIf(!hasDb)("with the database", () => {
    afterAll(cleanUp);

    it("saves a complete dummy submission under the signed-in member", async () => {
      await cleanUp();
      const result = await submitQuestionnaire({}, dummyForm(3));
      expect(result).toEqual({ saved: true });
      const saved = await getAnswers(ME.id);
      expect(saved?.["experience"]).toBeDefined();
    });

    it("ignores a member id smuggled into the form (can't answer as someone else)", async () => {
      await cleanUp();
      const form = dummyForm(1);
      form.set("member", OTHER);
      form.set("member_id", OTHER);
      await submitQuestionnaire({}, form);
      expect(await getAnswers(OTHER)).toBeUndefined();
      expect(await getAnswers(ME.id)).toBeDefined();
    });
  });
});
