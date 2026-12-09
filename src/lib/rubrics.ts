import { db, ensureSchema } from "@/lib/db";
import type { Rubric } from "@/lib/rubric";

export type SavedRubric = {
  id: number;
  createdAt: string;
  createdBy: string;
  charterId: number;
  source: "ai" | "edit";
  feedback?: string;
  model?: string;
  isActive: boolean;
  content: Rubric;
};

const toRubric = (r: Record<string, unknown>): SavedRubric => ({
  id: Number(r.id),
  createdAt: new Date(r.created_at as string).toISOString(),
  createdBy: String(r.created_by),
  charterId: Number(r.charter_id),
  source: r.source as "ai" | "edit",
  feedback: (r.feedback as string | null) ?? undefined,
  model: (r.model as string | null) ?? undefined,
  isActive: Boolean(r.is_active),
  content: r.content as Rubric,
});

export async function saveRubric(input: {
  createdBy: string;
  charterId: number;
  source: "ai" | "edit";
  feedback?: string;
  model?: string;
  content: Rubric;
}): Promise<number> {
  await ensureSchema();
  const rows = await db()`
    INSERT INTO rubrics (created_by, charter_id, source, feedback, model, content)
    VALUES (${input.createdBy}, ${input.charterId}, ${input.source}, ${input.feedback ?? null},
            ${input.model ?? null}, ${JSON.stringify(input.content)}::jsonb)
    RETURNING id`;
  return Number(rows[0].id);
}

export async function getRubric(id: number): Promise<SavedRubric | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT * FROM rubrics WHERE id = ${id}`;
  return rows[0] ? toRubric(rows[0]) : undefined;
}

export async function getLatestRubric(): Promise<SavedRubric | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT * FROM rubrics ORDER BY created_at DESC, id DESC LIMIT 1`;
  return rows[0] ? toRubric(rows[0]) : undefined;
}

export async function getActiveRubric(): Promise<SavedRubric | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT * FROM rubrics WHERE is_active LIMIT 1`;
  return rows[0] ? toRubric(rows[0]) : undefined;
}

export async function listRubrics(): Promise<Omit<SavedRubric, "content">[]> {
  await ensureSchema();
  const rows = await db()`
    SELECT id, created_at, created_by, charter_id, source, feedback, model, is_active
    FROM rubrics ORDER BY created_at DESC, id DESC`;
  return rows.map((r) => {
    const rubric: Partial<SavedRubric> = toRubric({ ...r, content: null });
    delete rubric.content;
    return rubric as Omit<SavedRubric, "content">;
  });
}

// Exactly one rubric is active at a time. One statement, so it is all-or-nothing:
// an unknown id changes nothing (the current active rubric stays active).
export async function activateRubric(id: number): Promise<boolean> {
  await ensureSchema();
  const rows = await db()`
    UPDATE rubrics SET is_active = (id = ${id})
    WHERE EXISTS (SELECT 1 FROM rubrics WHERE id = ${id}) AND (is_active OR id = ${id})
    RETURNING id`;
  return rows.length > 0;
}
