"use server";

import { revalidatePath } from "next/cache";
import { DocumentSchema, type DealDocument } from "@/lib/deal-pages";
import { getDeal, saveDeal, saveDocument } from "@/lib/deals";
import { parseFormC, type FormC } from "@/lib/formc";
import { getCurrentMember } from "@/lib/member";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export async function createDeal(xml: string): Promise<Result<{ id: number }>> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, error: "Pick your name first." };
  if (typeof xml !== "string" || xml.length > 200_000) return { ok: false, error: "That file is too large." };

  let facts: FormC;
  try {
    facts = parseFormC(xml);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  try {
    const id = await saveDeal(member.id, facts);
    revalidatePath("/deals");
    revalidatePath(`/deals/${id}`);
    return { ok: true, id };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Couldn't save the deal. Please try again." };
  }
}

// One document per call keeps each request under the 1 MB limit.
export async function addDocument(dealId: number, doc: DealDocument): Promise<Result> {
  if (!(await getCurrentMember())) return { ok: false, error: "Pick your name first." };
  const parsed = DocumentSchema.safeParse(doc);
  if (!parsed.success || !Number.isInteger(dealId)) return { ok: false, error: `Couldn't accept ${doc?.name ?? "that file"}.` };

  try {
    if (!(await getDeal(dealId))) return { ok: false, error: "That deal no longer exists." };
    await saveDocument(dealId, parsed.data);
  } catch (e) {
    console.error(e);
    return { ok: false, error: `Couldn't save ${parsed.data.name}. Please try again.` };
  }
  revalidatePath(`/deals/${dealId}`);
  return { ok: true };
}
