"use server";

import { revalidatePath } from "next/cache";
import { MEMBERS } from "@/config/members";
import { analyze, answersFingerprint } from "@/lib/analysis";
import { getCurrentMember } from "@/lib/member";
import { getAllAnswers } from "@/lib/questionnaire";
import { saveSummary } from "@/lib/summaries";
import { generateAgenda } from "@/lib/summary-ai";

export type GenerateState = { error?: string; done?: boolean };

// Any member can press Generate, but only once everyone has answered.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function generateSummary(_prev: GenerateState): Promise<GenerateState> {
  const member = await getCurrentMember();
  if (!member) return { error: "Pick your name first." };

  const byMember = await getAllAnswers();
  const waiting = MEMBERS.filter((m) => !byMember[m.id]).map((m) => m.name);
  if (waiting.length) return { error: `Still waiting on ${waiting.join(", ")}.` };

  // Only the people in our member list count, in a stable order.
  const answers = Object.fromEntries(MEMBERS.map((m) => [m.id, byMember[m.id]]));
  const analysis = analyze(Object.values(answers));

  try {
    const { agenda, warnings, model } = await generateAgenda(
      analysis,
      MEMBERS.map((m) => m.name),
    );
    await saveSummary({
      createdBy: member.id,
      fingerprint: answersFingerprint(answers),
      memberCount: analysis.memberCount,
      model,
      result: {
        findings: analysis.findings,
        unaddressed: analysis.unaddressed,
        experienceGap: analysis.experienceGap,
        agenda,
        warnings,
      },
    });
  } catch (e) {
    console.error(e);
    return { error: "Couldn't generate the summary right now. Please try again in a moment." };
  }
  revalidatePath("/questionnaire/summary");
  return { done: true };
}
