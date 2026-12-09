import type { Analysis } from "@/lib/analysis";
import { db, ensureSchema } from "@/lib/db";
import { FIXED_AGENDA_ITEMS } from "@/config/agenda";
import type { Agenda } from "@/lib/summary-ai";

// What we keep of a summary: the word-level comparison and the checked agenda.
// The raw free-text snippets are NOT stored; the quotes in the agenda are.
export type SummaryResult = {
  findings: Analysis["findings"];
  unaddressed: Analysis["unaddressed"];
  experienceGap: boolean;
  agenda: Agenda;
  warnings: string[];
};

export type SavedSummary = {
  id: number;
  createdAt: string;
  createdBy: string;
  fingerprint: string;
  memberCount: number;
  model: string;
  result: SummaryResult;
};

export async function saveSummary(input: {
  createdBy: string;
  fingerprint: string;
  memberCount: number;
  model: string;
  result: SummaryResult;
}) {
  await ensureSchema();
  await db()`
    INSERT INTO questionnaire_summaries (created_by, fingerprint, member_count, model, result)
    VALUES (${input.createdBy}, ${input.fingerprint}, ${input.memberCount}, ${input.model},
            ${JSON.stringify(input.result)}::jsonb)`;
}

export async function getLatestSummary(): Promise<SavedSummary | undefined> {
  await ensureSchema();
  const rows = await db()`
    SELECT id, created_at, created_by, fingerprint, member_count, model, result
    FROM questionnaire_summaries ORDER BY created_at DESC, id DESC LIMIT 1`;
  const r = rows[0];
  if (!r) return undefined;
  return {
    id: Number(r.id),
    createdAt: new Date(r.created_at as string).toISOString(),
    createdBy: String(r.created_by),
    fingerprint: String(r.fingerprint),
    memberCount: Number(r.member_count),
    model: String(r.model),
    result: r.result as SummaryResult,
  };
}

// The AI's agenda items with our fixed items in front (skipping any already present).
export function agendaItems(items: Agenda["agenda"]): Agenda["agenda"] {
  const have = new Set(items.map((i) => i.title));
  return [...FIXED_AGENDA_ITEMS.filter((f) => !have.has(f.title)), ...items];
}
