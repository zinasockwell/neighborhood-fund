"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getLatestCharter } from "@/lib/charters";
import { getCurrentMember } from "@/lib/member";
import { parseRubricForm } from "@/lib/rubric-form";
import { generateRubric } from "@/lib/rubric-ai";
import { activateRubric, getRubric, saveRubric } from "@/lib/rubrics";

export type RubricActionState = { error?: string; errors?: Record<string, string> };

const MAX_FEEDBACK = 1000;
const idOf = (v: FormDataEntryValue | null) => (/^\d+$/.test(String(v ?? "")) ? Number(v) : undefined);

// Any member can draft a rubric from the latest charter. Optionally revises an
// existing rubric using the group's feedback. Always saves a NEW version.
export async function draftRubric(_prev: RubricActionState, form: FormData): Promise<RubricActionState> {
  const member = await getCurrentMember();
  if (!member) return { error: "Pick your name first." };

  const charter = await getLatestCharter();
  if (!charter) return { error: "Save a charter first; the rubric is drafted from it." };

  const feedback = String(form.get("feedback") ?? "").trim();
  if (feedback.length > MAX_FEEDBACK) return { error: `Please keep feedback under ${MAX_FEEDBACK} characters.` };

  const baseId = idOf(form.get("baseId"));
  const previous = baseId ? (await getRubric(baseId))?.content : undefined;

  try {
    const { rubric, model } = await generateRubric(charter.content, { feedback: feedback || undefined, previous });
    await saveRubric({
      createdBy: member.id,
      charterId: charter.id,
      source: "ai",
      feedback: feedback || undefined,
      model,
      content: rubric,
    });
  } catch (e) {
    console.error(e);
    return { error: "Couldn't draft the rubric right now. Please try again in a moment." };
  }
  redirect("/charter/rubric");
}

// Saves the group's hand edits as a NEW version (nothing is overwritten).
export async function saveRubricEdit(_prev: RubricActionState, form: FormData): Promise<RubricActionState> {
  const member = await getCurrentMember();
  if (!member) return { error: "Pick your name first." };

  const base = await getRubric(idOf(form.get("baseId")) ?? -1);
  if (!base) return { error: "That rubric no longer exists." };

  const { rubric, errors } = parseRubricForm(form);
  if (Object.keys(errors).length) return { errors };

  try {
    await saveRubric({ createdBy: member.id, charterId: base.charterId, source: "edit", content: rubric });
  } catch (e) {
    console.error(e);
    return { error: "Couldn't save the rubric. Please try again." };
  }
  redirect("/charter/rubric");
}

// Marks one rubric as the one used to score deals.
export async function makeActive(form: FormData): Promise<void> {
  const member = await getCurrentMember();
  const id = idOf(form.get("id"));
  if (!member || !id) return;
  await activateRubric(id);
  revalidatePath("/charter/rubric");
}
