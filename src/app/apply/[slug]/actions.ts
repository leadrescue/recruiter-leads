"use server";

import { redirect } from "next/navigation";
import { clientKey } from "@/lib/client-ip";
import { getStore } from "@/lib/db";
import { FIELDS, parseLeadInput } from "@/lib/form-schema";
import { createRateLimiter } from "@/lib/rate-limit";

const ONE_HOUR_MS = 60 * 60 * 1000;
const limiter = createRateLimiter({ max: 10, windowMs: ONE_HOUR_MS });

export type ApplyState = {
  readonly errors?: Readonly<Record<string, string>>;
  readonly values?: Readonly<Record<string, string>>;
  readonly formError?: string;
};

function submittedValues(raw: Record<string, FormDataEntryValue>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of FIELDS) {
    const value = raw[field.key];
    if (typeof value === "string") values[field.key] = value;
  }
  return values;
}

export async function submitApplication(
  slug: string,
  _prev: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  const raw = Object.fromEntries(formData);

  // The honeypot field is hidden from people; a bot that fills it gets the normal thank-you page and nothing is stored.
  if (typeof raw.website === "string" && raw.website !== "") {
    redirect(`/apply/${encodeURIComponent(slug)}/thanks`);
  }

  if (!limiter.check(`${await clientKey()}:${slug}`)) {
    return { formError: "Too many submissions from your network. Please try again later." };
  }

  const store = getStore();
  const recruiter = store.getRecruiterBySlug(slug);
  if (!recruiter) return { formError: "This application link is not valid." };

  const parsed = parseLeadInput(raw);
  if (!parsed.ok) return { errors: parsed.errors, values: submittedValues(raw) };

  store.insertLead(recruiter.id, parsed.data);
  redirect(`/apply/${encodeURIComponent(recruiter.slug)}/thanks`);
}
