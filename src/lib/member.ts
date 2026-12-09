import { cookies } from "next/headers";
import { MEMBER_COOKIE } from "@/lib/auth";
import { findMember, type Member } from "@/config/members";

// The member using this browser, for server pages and actions.
// Later pages (e.g. the questionnaire) use this to know whose answers to save.
export async function getCurrentMember(): Promise<Member | undefined> {
  const jar = await cookies();
  return findMember(jar.get(MEMBER_COOKIE)?.value);
}
