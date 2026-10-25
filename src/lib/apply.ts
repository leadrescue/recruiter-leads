import { validateAnswers } from "@/lib/form-schema";
import { HONEYPOT_FIELD } from "@/lib/honeypot";
import type { Store } from "@/lib/store";

type Limiter = { check(key: string): boolean };

export type ApplyDeps = {
  readonly store: Pick<Store, "getRecruiterBySlug" | "insertLead">;
  readonly limiter: Limiter;
  readonly address: string;
};

export type ApplyOutcome =
  | { readonly kind: "stored"; readonly leadId: string; readonly slug: string }
  | { readonly kind: "invalid"; readonly errors: Readonly<Record<string, string>> }
  | { readonly kind: "rate-limited" }
  | { readonly kind: "blocked" }
  | { readonly kind: "unknown-recruiter" };

// Only an application that passes validation counts against the limit, so people correcting mistakes are never locked out.
// A filled honeypot is reported as blocked, never as stored.
export function processApplication(
  { store, limiter, address }: ApplyDeps,
  slug: string,
  raw: Readonly<Record<string, string>>,
): ApplyOutcome {
  if ((raw[HONEYPOT_FIELD] ?? "").trim() !== "") return { kind: "blocked" };

  const recruiter = store.getRecruiterBySlug(slug);
  if (!recruiter) return { kind: "unknown-recruiter" };

  const parsed = validateAnswers(raw);
  if (!parsed.ok) return { kind: "invalid", errors: parsed.errors };

  if (!limiter.check(`${address}:${recruiter.slug}`)) return { kind: "rate-limited" };

  const lead = store.insertLead(recruiter.id, parsed.data);
  return { kind: "stored", leadId: lead.id, slug: recruiter.slug };
}
