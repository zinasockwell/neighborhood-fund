"use server";

import { revalidatePath } from "next/cache";
import { parseOutcome, parseView } from "@/lib/decision";
import { getDeal } from "@/lib/deals";
import { addNote, addView } from "@/lib/decisions";
import { getCurrentMember } from "@/lib/member";

export type DecisionState = { errors?: Record<string, string>; saved?: boolean; failed?: string };

async function dealIdOf(form: FormData) {
  const id = Number(form.get("dealId"));
  return Number.isInteger(id) && id > 0 && (await getDeal(id)) ? id : undefined;
}

// A member records their OWN view. It is filed under the signed-in member,
// never under a name sent by the browser.
export async function saveMyView(_prev: DecisionState, form: FormData): Promise<DecisionState> {
  const member = await getCurrentMember();
  if (!member) return { failed: "Pick your name first." };
  const { value, errors } = parseView(form);
  if (!value) return { errors };
  try {
    const dealId = await dealIdOf(form);
    if (!dealId) return { failed: "That deal no longer exists." };
    await addView(dealId, member.id, value);
    revalidatePath(`/deals/${dealId}`);
    revalidatePath("/decisions");
  } catch (e) {
    console.error(e);
    return { failed: "Couldn't save. Please try again." };
  }
  return { saved: true };
}

// Any member can record where the group landed.
export async function saveGroupNote(_prev: DecisionState, form: FormData): Promise<DecisionState> {
  const member = await getCurrentMember();
  if (!member) return { failed: "Pick your name first." };
  const { value, errors } = parseOutcome(form);
  if (!value) return { errors };
  try {
    const dealId = await dealIdOf(form);
    if (!dealId) return { failed: "That deal no longer exists." };
    await addNote(dealId, member.id, value);
    revalidatePath(`/deals/${dealId}`);
    revalidatePath("/decisions");
  } catch (e) {
    console.error(e);
    return { failed: "Couldn't save. Please try again." };
  }
  return { saved: true };
}
