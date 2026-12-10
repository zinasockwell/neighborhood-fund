import "server-only";
import { getActiveRubric, getLatestRubric, type SavedRubric } from "@/lib/rubrics";

// The rubric used to score: the active one, else the newest draft. Undefined
// means the group has none yet and the placeholder is used.
export async function rubricForScoring(): Promise<SavedRubric | undefined> {
  return (await getActiveRubric()) ?? (await getLatestRubric());
}
