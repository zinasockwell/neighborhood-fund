"use server";

import { revalidatePath } from "next/cache";
import { parseCharter } from "@/lib/charter";
import { saveCharter } from "@/lib/charters";
import { getCurrentMember } from "@/lib/member";

export type SaveCharterState = { errors?: Record<string, string>; saved?: boolean; failed?: string };

// Any member can save. Every save is a NEW version; nothing is overwritten.
export async function submitCharter(_prev: SaveCharterState, form: FormData): Promise<SaveCharterState> {
  const member = await getCurrentMember();
  if (!member) return { failed: "Pick your name first." };

  const { content, errors } = parseCharter(form);
  if (Object.keys(errors).length) return { errors };

  try {
    await saveCharter(member.id, content);
  } catch (e) {
    console.error(e);
    return { failed: "Couldn't save the charter. Please try again." };
  }
  revalidatePath("/charter");
  return { saved: true };
}
