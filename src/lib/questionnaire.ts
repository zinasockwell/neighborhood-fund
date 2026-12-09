import { db, ensureSchema } from "@/lib/db";
import type { Answers } from "@/lib/answers";

export async function getAnswers(memberId: string): Promise<Answers | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT answers FROM questionnaire_responses WHERE member_id = ${memberId}`;
  return rows[0]?.answers as Answers | undefined;
}

export async function saveAnswers(memberId: string, answers: Answers) {
  await ensureSchema();
  await db()`
    INSERT INTO questionnaire_responses (member_id, answers)
    VALUES (${memberId}, ${JSON.stringify(answers)}::jsonb)
    ON CONFLICT (member_id)
    DO UPDATE SET answers = EXCLUDED.answers, updated_at = now()`;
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
