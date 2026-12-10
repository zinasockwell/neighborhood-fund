import "server-only";
import { db, ensureSchema } from "@/lib/db";
import type { Analysis } from "@/lib/score";

export type SavedAnalysis = { id: number; createdAt: string; createdBy: string; model: string; content: Analysis };

// Every run is kept, so scores can be compared between runs and rubrics.
export async function saveAnalysis(dealId: number, createdBy: string, model: string, content: Analysis) {
  await ensureSchema();
  await db()`
    INSERT INTO deal_analyses (deal_id, created_by, model, content)
    VALUES (${dealId}, ${createdBy}, ${model}, ${JSON.stringify(content)}::jsonb)`;
}

export async function listAnalyses(dealId: number): Promise<SavedAnalysis[]> {
  await ensureSchema();
  const rows = await db()`
    SELECT * FROM deal_analyses WHERE deal_id = ${dealId} ORDER BY created_at DESC, id DESC`;
  return rows.map((r) => ({
    id: Number(r.id),
    createdAt: new Date(r.created_at as string).toISOString(),
    createdBy: String(r.created_by),
    model: String(r.model),
    content: r.content as Analysis,
  }));
}
