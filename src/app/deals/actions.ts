"use server";

import { revalidatePath } from "next/cache";
import { PLACEHOLDER_RUBRIC } from "@/config/placeholder-rubric";
import { listAnalyses, saveAnalysis, saveIdeas } from "@/lib/analyses";
import { charterText } from "@/lib/charter";
import { getLatestCharter } from "@/lib/charters";
import { DocumentSchema, type DealDocument } from "@/lib/deal-pages";
import { getDeal, getDocuments, saveDeal, saveDocument } from "@/lib/deals";
import { parseFormC, type FormC } from "@/lib/formc";
import { generateIdeas } from "@/lib/ideas-ai";
import { getCurrentMember } from "@/lib/member";
import { rubricForScoring } from "@/lib/rubric-choice";
import { sourcesFor } from "@/lib/score";
import { scoreDeal } from "@/lib/score-ai";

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

export type ScoreState = { error?: string };

export async function runScoring(_prev: ScoreState, form: FormData): Promise<ScoreState> {
  const member = await getCurrentMember();
  if (!member) return { error: "Pick your name first." };
  const dealId = Number(form.get("dealId"));
  if (!Number.isInteger(dealId) || dealId < 1) return { error: "That deal no longer exists." };

  try {
    const deal = await getDeal(dealId);
    if (!deal) return { error: "That deal no longer exists." };
    const documents = await getDocuments(dealId);
    if (!documents.length) return { error: "Add the filing's PDFs first." };

    const chosen = await rubricForScoring();
    const rubric = chosen?.content ?? PLACEHOLDER_RUBRIC;
    const { model, ...results } = await scoreDeal(rubric, sourcesFor(deal.facts, documents));
    await saveAnalysis(dealId, member.id, model, {
      rubricId: chosen?.id ?? null,
      pagesTotal: documents.reduce((n, d) => n + d.pages.length, 0),
      ...results,
    });
  } catch (e) {
    console.error(e);
    return { error: "Scoring didn't finish, so nothing was saved. Please try again." };
  }
  revalidatePath(`/deals/${dealId}`);
  return {};
}

export async function runIdeas(_prev: ScoreState, form: FormData): Promise<ScoreState> {
  const member = await getCurrentMember();
  if (!member) return { error: "Pick your name first." };
  const dealId = Number(form.get("dealId"));
  if (!Number.isInteger(dealId) || dealId < 1) return { error: "That deal no longer exists." };

  try {
    const deal = await getDeal(dealId);
    if (!deal) return { error: "That deal no longer exists." };
    const documents = await getDocuments(dealId);
    if (!documents.length) return { error: "Add the filing's PDFs first." };

    const [charter, runs] = await Promise.all([getLatestCharter(), listAnalyses(dealId)]);
    const { model, ...ideas } = await generateIdeas({
      securityType: deal.facts.securityType,
      sources: sourcesFor(deal.facts, documents),
      charter: charter && charterText(charter.content),
      criteria: runs[0]?.content.criteria,
    });
    await saveIdeas(dealId, member.id, model, ideas);
  } catch (e) {
    console.error(e);
    return { error: "That didn't finish, so nothing was saved. Please try again." };
  }
  revalidatePath(`/deals/${dealId}`);
  return {};
}
