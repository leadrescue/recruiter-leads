"use server";

import { redirect } from "next/navigation";
import { clientKey } from "@/lib/client-ip";
import { getStore } from "@/lib/db";
import { createRateLimiter } from "@/lib/rate-limit";
import { endSession, startSession } from "@/lib/session";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const byAddress = createRateLimiter({ max: 20, windowMs: FIFTEEN_MINUTES_MS });
const byEmail = createRateLimiter({ max: 8, windowMs: FIFTEEN_MINUTES_MS });

export type LoginState = { readonly error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const address = await clientKey();
  if (!byAddress.check(address) || !byEmail.check(email)) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }

  const recruiter = await getStore().authenticate(email, password);
  if (!recruiter) return { error: "Wrong email or password." };

  byEmail.reset(email);
  await startSession(recruiter.id);
  redirect("/dashboard");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
