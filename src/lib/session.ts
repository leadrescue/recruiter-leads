import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getStore } from "@/lib/db";
import { SESSION_TTL_MS } from "@/lib/store";
import type { Recruiter } from "@/lib/types";

export const SESSION_COOKIE = "rl_session";

export async function startSession(recruiterId: string): Promise<void> {
  const token = getStore().createSession(recruiterId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) getStore().deleteSession(token);
  jar.delete(SESSION_COOKIE);
}

export const getCurrentRecruiter = cache(async (): Promise<Recruiter | undefined> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getStore().getSessionRecruiter(token) : undefined;
});

export async function requireRecruiter(): Promise<Recruiter> {
  const recruiter = await getCurrentRecruiter();
  if (!recruiter) redirect("/login");
  return recruiter;
}

export async function requireAdmin(): Promise<Recruiter> {
  const recruiter = await requireRecruiter();
  if (recruiter.role !== "admin") notFound();
  return recruiter;
}
