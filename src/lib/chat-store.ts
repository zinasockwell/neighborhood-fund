import "server-only";
import type { Answers, AnswerValue } from "@/lib/answers";
import type { Note, NoteKind } from "@/lib/chat";
import { db, ensureSchema } from "@/lib/db";
import { getAnswers, saveAnswers } from "@/lib/questionnaire";

// What the chat shows: the member's unfinished draft if they have one,
// otherwise their finished answers (so they can revisit and change them).
export async function getWorkingAnswers(memberId: string): Promise<Answers> {
  await ensureSchema();
  const rows = await db()`SELECT answers FROM questionnaire_drafts WHERE member_id = ${memberId}`;
  return (rows[0]?.answers as Answers | undefined) ?? (await getAnswers(memberId)) ?? {};
}

// Saves one answer into the draft, starting the draft from the finished answers
// if there is no draft yet.
export async function saveDraftAnswer(memberId: string, questionId: string, value: AnswerValue): Promise<void> {
  const base = await getWorkingAnswers(memberId);
  const next = JSON.stringify({ ...base, [questionId]: value });
  await db()`
    INSERT INTO questionnaire_drafts (member_id, answers) VALUES (${memberId}, ${next}::jsonb)
    ON CONFLICT (member_id) DO UPDATE SET answers = EXCLUDED.answers, updated_at = now()`;
}

// Starts a fresh pass: an empty draft. The saved answers are untouched until the
// member saves the new pass, so the group summary keeps using them meanwhile.
export async function startOverDraft(memberId: string): Promise<void> {
  await ensureSchema();
  await db()`
    INSERT INTO questionnaire_drafts (member_id, answers) VALUES (${memberId}, '{}'::jsonb)
    ON CONFLICT (member_id) DO UPDATE SET answers = '{}'::jsonb, updated_at = now()`;
}

export async function clearDraft(memberId: string): Promise<void> {
  await ensureSchema();
  await db()`DELETE FROM questionnaire_drafts WHERE member_id = ${memberId}`;
}

// Turns the draft into the member's finished answers.
export async function finishDraft(memberId: string, answers: Answers): Promise<void> {
  await saveAnswers(memberId, answers);
  await clearDraft(memberId);
}

export async function addNote(memberId: string, questionId: string | null, kind: NoteKind, text: string) {
  await ensureSchema();
  await db()`
    INSERT INTO questionnaire_notes (member_id, question_id, kind, text)
    VALUES (${memberId}, ${questionId}, ${kind}, ${text})`;
}

export async function listNotes(memberId: string): Promise<Note[]> {
  await ensureSchema();
  const rows = await db()`
    SELECT id, question_id, kind, text, created_at FROM questionnaire_notes
    WHERE member_id = ${memberId} ORDER BY created_at, id`;
  return rows.map((r) => ({
    id: Number(r.id),
    questionId: (r.question_id as string | null) ?? null,
    kind: r.kind as NoteKind,
    text: String(r.text),
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}

// Only ever removes the member's own note.
export async function deleteNote(memberId: string, id: number): Promise<void> {
  await ensureSchema();
  await db()`DELETE FROM questionnaire_notes WHERE id = ${id} AND member_id = ${memberId}`;
}
