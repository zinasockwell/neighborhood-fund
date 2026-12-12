import "server-only";
import { db, ensureSchema } from "@/lib/db";
import type { Outcome, OutcomeInput, ViewEntry, ViewInput } from "@/lib/decision";

export type GroupNote = { id: number; createdAt: string; createdBy: string } & OutcomeInput;

// Both tables only ever grow: changing your view or the group's note adds a new
// row, and the newest is the one shown.
export async function addView(dealId: number, memberId: string, v: ViewInput): Promise<void> {
  await ensureSchema();
  await db()`
    INSERT INTO deal_views (deal_id, member_id, stance, reason, amount)
    VALUES (${dealId}, ${memberId}, ${v.stance}, ${v.reason}, ${v.amount})`;
}

export async function addNote(dealId: number, memberId: string, n: OutcomeInput): Promise<void> {
  await ensureSchema();
  await db()`
    INSERT INTO deal_outcomes (deal_id, created_by, outcome, summary, dissent)
    VALUES (${dealId}, ${memberId}, ${n.outcome}, ${n.summary}, ${n.dissent})`;
}

type ViewRow = { deal_id: string; member_id: string; stance: ViewEntry["stance"]; reason: string; amount: string | null; created_at: Date };
const toEntry = (r: ViewRow): ViewEntry => ({
  memberId: r.member_id,
  stance: r.stance,
  reason: r.reason,
  amount: r.amount === null ? null : Number(r.amount),
  createdAt: new Date(r.created_at).toISOString(),
});
type NoteRow = { id: string; deal_id: string; created_at: Date; created_by: string; outcome: Outcome; summary: string; dissent: string };
const toNote = (r: NoteRow): GroupNote => ({
  id: Number(r.id),
  createdAt: new Date(r.created_at).toISOString(),
  createdBy: r.created_by,
  outcome: r.outcome,
  summary: r.summary,
  dissent: r.dissent,
});

// Everything recorded for one deal: every view ever saved, and every group note.
export async function getDecisionRecord(dealId: number) {
  await ensureSchema();
  const [views, notes] = await Promise.all([
    db()`SELECT * FROM deal_views WHERE deal_id = ${dealId} ORDER BY created_at, id`.then((r) => r as ViewRow[]),
    db()`SELECT * FROM deal_outcomes WHERE deal_id = ${dealId} ORDER BY created_at DESC, id DESC`.then((r) => r as NoteRow[]),
  ]);
  return { views: views.map(toEntry), notes: notes.map(toNote) };
}

// The same for every deal, for the overview page.
export async function getAllDecisionRecords() {
  await ensureSchema();
  const [views, notes] = await Promise.all([
    db()`SELECT * FROM deal_views ORDER BY created_at, id`.then((r) => r as ViewRow[]),
    db()`SELECT * FROM deal_outcomes ORDER BY created_at DESC, id DESC`.then((r) => r as NoteRow[]),
  ]);
  const byDeal = new Map<number, { views: ViewEntry[]; notes: GroupNote[] }>();
  const slot = (id: string) => {
    const k = Number(id);
    if (!byDeal.has(k)) byDeal.set(k, { views: [], notes: [] });
    return byDeal.get(k)!;
  };
  for (const r of views) slot(r.deal_id).views.push(toEntry(r));
  for (const r of notes) slot(r.deal_id).notes.push(toNote(r));
  return byDeal;
}
