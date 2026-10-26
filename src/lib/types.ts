export const STATUSES = ["new", "contacted", "qualified", "closed"] as const;
export type LeadStatus = (typeof STATUSES)[number];

export type LeadAnswers = Readonly<Record<string, string>>;

export type LeadView = {
  readonly id: string;
  readonly createdAt: string;
  readonly status: LeadStatus;
  readonly notes: string;
  readonly answers: LeadAnswers;
};

export type Lead = LeadView & { readonly recruiterId: string };

export type UnreadableLead = { readonly id: string; readonly createdAt: string };

export type LeadReport = {
  readonly leads: readonly Lead[];
  readonly unreadable: readonly UnreadableLead[];
};

export type Role = "admin" | "recruiter";

export type RemoveRecruiterResult =
  | { readonly ok: true; readonly removed: Recruiter; readonly reassigned: number }
  | { readonly ok: false; readonly reason: "not-found" | "self" | "last-admin" | "invalid-target" }
  | { readonly ok: false; readonly reason: "has-leads"; readonly leadCount: number };

export type Recruiter = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly slug: string;
  readonly role: Role;
  readonly createdAt: string;
};

export type RecruiterSummary = Recruiter & { readonly leadCount: number };
