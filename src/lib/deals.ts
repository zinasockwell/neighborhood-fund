import "server-only";
import { db, ensureSchema } from "@/lib/db";
import type { DealDocument, DealPage } from "@/lib/deal-pages";
import type { FormC } from "@/lib/formc";

export type Deal = { id: number; createdAt: string; createdBy: string; facts: FormC };

type Row = { id: string; created_at: Date; created_by: string; facts: FormC };
const toDeal = (r: Row): Deal => ({
  id: Number(r.id),
  createdAt: new Date(r.created_at).toISOString(),
  createdBy: r.created_by,
  facts: r.facts,
});

// One deal per company (SEC CIK number). Uploading an amended cover form
// replaces the facts and keeps the documents.
export async function saveDeal(memberId: string, facts: FormC): Promise<number> {
  await ensureSchema();
  const [row] = (await db()`
    INSERT INTO deals (cik, created_by, facts)
    VALUES (${facts.cik}, ${memberId}, ${JSON.stringify(facts)}::jsonb)
    ON CONFLICT (cik) DO UPDATE SET facts = EXCLUDED.facts
    RETURNING id`) as { id: string }[];
  return Number(row.id);
}

export async function listDeals(): Promise<Deal[]> {
  await ensureSchema();
  const rows = (await db()`SELECT * FROM deals ORDER BY created_at DESC`) as Row[];
  return rows.map(toDeal);
}

export async function getDeal(id: number): Promise<Deal | undefined> {
  await ensureSchema();
  const rows = (await db()`SELECT * FROM deals WHERE id = ${id}`) as Row[];
  return rows[0] && toDeal(rows[0]);
}

// Uploading a file with the same name again replaces it.
export async function saveDocument(dealId: number, doc: DealDocument): Promise<void> {
  await ensureSchema();
  await db()`
    INSERT INTO deal_documents (deal_id, name, pages)
    VALUES (${dealId}, ${doc.name}, ${JSON.stringify(doc.pages)}::jsonb)
    ON CONFLICT (deal_id, name) DO UPDATE SET pages = EXCLUDED.pages`;
}

export async function getDocuments(dealId: number): Promise<DealDocument[]> {
  await ensureSchema();
  const rows = (await db()`
    SELECT name, pages FROM deal_documents WHERE deal_id = ${dealId}`) as { name: string; pages: DealPage[] }[];
  // "document_2" before "document_10".
  return rows.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}
