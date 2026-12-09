"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, sessionToken } from "@/lib/auth";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode) {
    return { error: "The app has no passcode set yet. Add APP_PASSCODE to the environment." };
  }
  if (String(formData.get("passcode") ?? "") !== passcode) {
    return { error: "That passcode isn't right." };
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, await sessionToken(passcode), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  const next = String(formData.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}
