"use server";

import { redirect } from "next/navigation";
import { processApplication } from "@/lib/apply";
import { clientKey } from "@/lib/client-ip";
import { getStore } from "@/lib/db";
import { FIELDS, collectFormValues } from "@/lib/form-schema";
import { createRateLimiter } from "@/lib/rate-limit";

const ONE_HOUR_MS = 60 * 60 * 1000;
const limiter = createRateLimiter({ max: 10, windowMs: ONE_HOUR_MS });

export type ApplyState = {
  readonly errors?: Readonly<Record<string, string>>;
  readonly values?: Readonly<Record<string, string>>;
  readonly formError?: string;
};

function submittedValues(raw: Readonly<Record<string, string>>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of FIELDS) {
    const value = raw[field.key];
    if (value !== undefined) values[field.key] = value;
  }
  return values;
}

export async function submitApplication(
  slug: string,
  _prev: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  const raw = collectFormValues(formData);
  const outcome = processApplication({ store: getStore(), limiter, address: await clientKey() }, slug, raw);

  switch (outcome.kind) {
    case "stored":
      redirect(`/apply/${encodeURIComponent(outcome.slug)}/thanks?ref=${encodeURIComponent(outcome.leadId)}`);
    case "invalid":
      return { errors: outcome.errors, values: submittedValues(raw) };
    case "rate-limited":
      return { formError: "Too many submissions from your network. Please try again later.", values: submittedValues(raw) };
    case "blocked":
      return {
        formError: "We could not send this application. Please try submitting it again.",
        values: submittedValues(raw),
      };
    case "unknown-recruiter":
      return { formError: "This application link is not valid.", values: submittedValues(raw) };
  }
}
