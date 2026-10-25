import type { LeadAnswers } from "@/lib/types";

export type FieldType = "text" | "date" | "select" | "email" | "tel";

export type FieldDef = {
  readonly key: string;
  readonly label: string;
  readonly type: FieldType;
  readonly required: boolean;
  readonly section: string;
  readonly help?: string;
  readonly options?: readonly string[];
};

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID",
  "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO",
  "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
  "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "PR",
  "GU", "VI", "AS", "MP", "AA", "AE", "AP", "Outside the U.S.",
] as const;

const NAME = "Sections 1-3: Name and identity";
const CONTACT = "Contact";

export const FIELDS: readonly FieldDef[] = [
  { key: "lastName", label: "Last name", type: "text", required: true, section: NAME },
  { key: "firstName", label: "First name", type: "text", required: true, section: NAME },
  {
    key: "middleName",
    label: "Middle name",
    type: "text",
    required: false,
    section: NAME,
    help: "Enter NMN if you have no middle name.",
  },
  { key: "suffix", label: "Suffix (Jr., III)", type: "text", required: false, section: NAME },
  { key: "dateOfBirth", label: "Date of birth", type: "date", required: true, section: NAME },
  { key: "cityOfBirth", label: "City of birth", type: "text", required: true, section: NAME },
  { key: "countyOfBirth", label: "County of birth", type: "text", required: false, section: NAME },
  {
    key: "stateOfBirth",
    label: "State of birth",
    type: "select",
    required: false,
    section: NAME,
    options: US_STATES,
  },
  { key: "countryOfBirth", label: "Country of birth", type: "text", required: true, section: NAME },
  { key: "email", label: "Email", type: "email", required: true, section: CONTACT },
  { key: "phone", label: "Phone", type: "tel", required: false, section: CONTACT },
];

export const MAX_VALUE_LENGTH = 200;
const MIN_BIRTH_YEAR = 1900;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-.\s]{7,25}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export type ParseResult =
  | { readonly ok: true; readonly data: LeadAnswers }
  | { readonly ok: false; readonly errors: Readonly<Record<string, string>> };

function isRealPastDate(value: string): string | undefined {
  const match = DATE_PATTERN.exec(value);
  if (!match) return "Use a valid date";
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!real) return "That date does not exist";
  if (year < MIN_BIRTH_YEAR) return "Enter a date after 1899";
  if (date.getTime() > Date.now()) return "Date cannot be in the future";
  return undefined;
}

function validateField(field: FieldDef, raw: unknown): { value: string; error?: string } {
  if (raw !== undefined && typeof raw !== "string") {
    return { value: "", error: "Invalid value" };
  }
  const value = (raw ?? "").trim();
  if (value === "") {
    return field.required ? { value, error: "Required" } : { value };
  }
  if (value.length > MAX_VALUE_LENGTH) {
    return { value, error: `Keep this under ${MAX_VALUE_LENGTH} characters` };
  }
  switch (field.type) {
    case "date": {
      const error = isRealPastDate(value);
      return error ? { value, error } : { value };
    }
    case "email":
      return EMAIL_PATTERN.test(value) ? { value } : { value, error: "Enter a valid email" };
    case "tel":
      return PHONE_PATTERN.test(value) ? { value } : { value, error: "Enter a valid phone number" };
    case "select":
      return field.options?.includes(value) ? { value } : { value, error: "Choose from the list" };
    default:
      return { value };
  }
}

export function parseLeadInput(input: unknown): ParseResult {
  if (typeof input !== "object" || input === null) {
    return { ok: false, errors: { form: "Invalid submission" } };
  }
  const source = input as Record<string, unknown>;
  const data: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const field of FIELDS) {
    const { value, error } = validateField(field, source[field.key]);
    if (error) errors[field.key] = error;
    else data[field.key] = value;
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}
