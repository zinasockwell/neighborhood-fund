"use server";

import { revalidatePath } from "next/cache";
import { parseAnswers } from "@/lib/answers";
import { getCurrentMember } from "@/lib/member";
import { clearDraft } from "@/lib/chat-store";
import { saveAnswers } from "@/lib/questionnaire";

export type SaveState = { errors?: Record<string, string>; saved?: boolean; failed?: string };

export async function submitQuestionnaire(_prev: SaveState, form: FormData): Promise<SaveState> {
  // The member always comes from the signed-in browser, never from the form,
  // so nobody can save answers under someone else's name by editing the page.
  const member = await getCurrentMember();
  if (!member) return { failed: "Pick your name first." };

  const { answers, errors } = parseAnswers(form);
  if (Object.keys(errors).length) return { errors };

  try {
    await saveAnswers(member.id, answers);
    await clearDraft(member.id); // a chat draft would otherwise hide what was just saved
  } catch (e) {
    console.error(e);
    return { failed: "Couldn't save your answers. Please try again." };
  }
  revalidatePath("/questionnaire");
  return { saved: true };
}
