import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { MEMBER_COOKIE, SESSION_COOKIE, isValidSession } from "@/lib/auth";
import { findMember } from "@/config/members";

// Runs before every page. Two checks, in order:
// 1. Has this browser entered the group passcode?  If not -> /login
// 2. Has it picked which member it is?             If not -> /who
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const next = pathname + search;

  if (!(await isValidSession(request.cookies.get(SESSION_COOKIE)?.value))) {
    return redirectTo("/login", next, request);
  }

  if (pathname !== "/who" && !findMember(request.cookies.get(MEMBER_COOKIE)?.value)) {
    return redirectTo("/who", next, request);
  }

  return NextResponse.next();
}

function redirectTo(path: string, next: string, request: NextRequest) {
  const url = new URL(path, request.url);
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the login page, Next.js internals and static files.
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico).*)"],
};
