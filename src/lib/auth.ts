// Shared-passcode gate for the group. The passcode lives only in the
// APP_PASSCODE environment variable; the cookie stores a hash of it, never
// the passcode itself.

export const SESSION_COOKIE = "nf_session";

// Which member is using this browser (option A: chosen from a list, not
// verified). Holds the member's id from src/config/members.ts.
export const MEMBER_COOKIE = "nf_member";

export async function sessionToken(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`neighborhood-fund:${passcode}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function isValidSession(token: string | undefined): Promise<boolean> {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode || !token) return false;
  return token === (await sessionToken(passcode));
}
