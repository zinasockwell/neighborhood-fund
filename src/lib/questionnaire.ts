import { db, ensureSchema } from "@/lib/db";
import type { Answers } from "@/lib/answers";

export async function getAnswers(memberId: string): Promise<Answers | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT answers FROM questionnaire_responses WHERE member_id = ${memberId}`;
  return rows[0]?.answers as Answers | undefined;
}

// Saves the member's current answers and adds the pass to their history. The
// history entry is skipped if nothing changed since the last one.
export async function saveAnswers(memberId: string, answers: Answers) {
  await ensureSchema();
  const sql = db();
  const json = JSON.stringify(answers);
  await sql.transaction([
    // Keep what is on file as a pass before replacing it (covers answers saved
    // before history existed).
    sql`
      INSERT INTO questionnaire_versions (member_id, answers, created_at)
      SELECT member_id, answers, updated_at FROM questionnaire_responses
      WHERE member_id = ${memberId}
        AND NOT EXISTS (SELECT 1 FROM questionnaire_versions WHERE member_id = ${memberId})`,
    sql`
      INSERT INTO questionnaire_responses (member_id, answers)
      VALUES (${memberId}, ${json}::jsonb)
      ON CONFLICT (member_id)
      DO UPDATE SET answers = EXCLUDED.answers, updated_at = now()`,
    sql`
      INSERT INTO questionnaire_versions (member_id, answers)
      SELECT ${memberId}, ${json}::jsonb
      WHERE (SELECT answers FROM questionnaire_versions WHERE member_id = ${memberId} ORDER BY id DESC LIMIT 1)
            IS DISTINCT FROM ${json}::jsonb`,
  ]);
}

export type AnswerVersion = { id: number; createdAt: string; answers: Answers };

// Every saved pass for a member, oldest first.
export async function listVersions(memberId: string): Promise<AnswerVersion[]> {
  await ensureSchema();
  const rows = await db()`
    SELECT id, answers, created_at FROM questionnaire_versions WHERE member_id = ${memberId} ORDER BY id`;
  return rows.map((r) => ({
    id: Number(r.id),
    createdAt: new Date(r.created_at as string).toISOString(),
    answers: r.answers as Answers,
  }));
}

// Who has submitted, without their answers (answers are private).
export async function submittedMemberIds(): Promise<Set<string>> {
  await ensureSchema();
  const rows = await db()`SELECT member_id FROM questionnaire_responses`;
  return new Set(rows.map((r) => String(r.member_id)));
}

// Everyone's answers, keyed by member id. Server-only: used to compare answers
// for the group summary. Never send this to the browser; answers are private.
export async function getAllAnswers(): Promise<Record<string, Answers>> {
  await ensureSchema();
  const rows = await db()`SELECT member_id, answers FROM questionnaire_responses`;
  return Object.fromEntries(rows.map((r) => [String(r.member_id), r.answers as Answers]));
}
