import type { CharterContent } from "@/lib/charter";
import { db, ensureSchema } from "@/lib/db";

export type SavedCharter = { id: number; createdAt: string; createdBy: string; content: CharterContent };

const toCharter = (r: Record<string, unknown>): SavedCharter => ({
  id: Number(r.id),
  createdAt: new Date(r.created_at as string).toISOString(),
  createdBy: String(r.created_by),
  content: r.content as CharterContent,
});

export async function saveCharter(createdBy: string, content: CharterContent): Promise<number> {
  await ensureSchema();
  const rows = await db()`
    INSERT INTO charters (created_by, content) VALUES (${createdBy}, ${JSON.stringify(content)}::jsonb)
    RETURNING id`;
  return Number(rows[0].id);
}

export async function getLatestCharter(): Promise<SavedCharter | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT * FROM charters ORDER BY created_at DESC, id DESC LIMIT 1`;
  return rows[0] ? toCharter(rows[0]) : undefined;
}

export async function getCharter(id: number): Promise<SavedCharter | undefined> {
  await ensureSchema();
  const rows = await db()`SELECT * FROM charters WHERE id = ${id}`;
  return rows[0] ? toCharter(rows[0]) : undefined;
}

// Version history, newest first (without the full content).
export async function listCharterVersions() {
  await ensureSchema();
  const rows = await db()`SELECT id, created_at, created_by FROM charters ORDER BY created_at DESC, id DESC`;
  return rows.map((r) => ({
    id: Number(r.id),
    createdAt: new Date(r.created_at as string).toISOString(),
    createdBy: String(r.created_by),
  }));
}
