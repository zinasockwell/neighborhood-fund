"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MEMBER_COOKIE } from "@/lib/auth";
import { findMember } from "@/config/members";

export async function chooseMember(formData: FormData) {
  const member = findMember(String(formData.get("member") ?? ""));
  if (!member) redirect("/who");

  const jar = await cookies();
  jar.set(MEMBER_COOKIE, member.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  const next = String(formData.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") && next !== "/who" ? next : "/");
}
