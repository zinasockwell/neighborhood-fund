"use server";

import { revalidatePath } from "next/cache";
import { deleteNote } from "@/lib/chat-store";
import { getCurrentMember } from "@/lib/member";

export async function removeNote(id: number): Promise<void> {
  const member = await getCurrentMember();
  if (!member || !Number.isInteger(id)) return;
  await deleteNote(member.id, id); // only ever the signed-in member's own note
  revalidatePath("/questionnaire/notes");
}
