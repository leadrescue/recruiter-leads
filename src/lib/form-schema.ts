import { SECTIONS } from "@/lib/form-content";
import type { Condition, FieldDef } from "@/lib/form-types";
import type { LeadAnswers } from "@/lib/types";

export type { Condition, FieldDef, FieldType, SectionDef } from "@/lib/form-types";
export { SECTIONS };

export const FIELDS: readonly FieldDef[] = SECTIONS.flatMap((section) => section.fields);

export const MAX_TEXT_LENGTH = 200;
export const MAX_AREA_LENGTH = 2000;
const MAX_MULTI_LENGTH = 1000;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-.\s]{7,25}$/;
const NUMBER_PATTERN = /^\d{1,3}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

type Values = Readonly<Record<string, string>>;

export type ParseResult =
  | { readonly ok: true; readonly data: LeadAnswers }
  | { readonly ok: false; readonly errors: Readonly<Record<string, string>> };

function conditionMet(condition: Condition, answers: Values): boolean {
  if ("equals" in condition) return answers[condition.key] === condition.equals;
  if ("filled" in condition) return (answers[condition.filled] ?? "") !== "";
  return condition.anyYes.some((key) => answers[key] === "Y");
}

function checkDate(value: string, past: boolean): string | undefined {
  const match = DATE_PATTERN.exec(value);
  if (!match) return "Use a valid date";
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!real) return "That date does not exist";
  if (year < MIN_YEAR) return "Enter a date after 1899";
  if (year > MAX_YEAR) return "Enter a date before 2101";
  if (past && date.getTime() > Date.now()) return "Date cannot be in the future";
  return undefined;
}

function lengthLimit(field: FieldDef): number {
  if (field.type === "textarea") return MAX_AREA_LENGTH;
  if (field.type === "multi") return MAX_MULTI_LENGTH;
  return MAX_TEXT_LENGTH;
}

function checkValue(field: FieldDef, value: string): string | undefined {
  switch (field.type) {
    case "date":
      return checkDate(value, field.datePast === true);
    case "email":
      return EMAIL_PATTERN.test(value) ? undefined : "Enter a valid email";
    case "tel":
      return PHONE_PATTERN.test(value) ? undefined : "Enter a valid phone number";
    case "number":
      return NUMBER_PATTERN.test(value) ? undefined : "Enter a whole number";
    case "select":
    case "radio":
      return field.options?.includes(value) ? undefined : "Choose from the list";
    case "yesno":
      return value === "Y" || value === "N" ? undefined : "Choose Yes or No";
    case "ack":
      return value === "Y" ? undefined : "You must agree to continue";
    case "multi":
      return value.split(",").every((part) => field.options?.includes(part)) ? undefined : "Choose from the list";
    default:
      return undefined;
  }
}

function validateField(field: FieldDef, raw: unknown): { value: string; error?: string } {
  if (raw !== undefined && typeof raw !== "string") return { value: "", error: "Invalid value" };
  const value = (raw ?? "").trim();
  if (value === "") {
    if (!field.required) return { value };
    return { value, error: field.type === "yesno" || field.type === "ack" ? "Please answer" : "Required" };
  }
  if (value.length > lengthLimit(field)) return { value, error: `Keep this under ${lengthLimit(field)} characters` };
  const error = checkValue(field, value);
  return error ? { value, error } : { value };
}

// Validates every visible field and returns only the answers that belong on the form. A field is visible while its
// condition holds; hidden fields are never required and anything sent for them is dropped. Pass section ids to report
// errors for those sections only (the answers are still evaluated in full so conditions work).
export function validateAnswers(input: unknown, onlySections?: readonly string[]): ParseResult {
  if (typeof input !== "object" || input === null) return { ok: false, errors: { form: "Invalid submission" } };
  const source = input as Record<string, unknown>;
  const data: Record<string, string> = {};
  const errors: Record<string, string> = {};

  for (const field of FIELDS) {
    if (field.showIf && !conditionMet(field.showIf, data)) continue;
    const { value, error } = validateField(field, source[field.key]);
    if (error) {
      if (!onlySections || onlySections.includes(field.section)) errors[field.key] = error;
    } else if (value !== "") {
      data[field.key] = value;
    }
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}

export function parseLeadInput(input: unknown): ParseResult {
  return validateAnswers(input);
}

// The keys of the fields that should currently be shown, given what has been typed so far.
export function visibleKeys(values: Values): ReadonlySet<string> {
  const known: Record<string, string> = {};
  const visible = new Set<string>();
  for (const field of FIELDS) {
    if (field.showIf && !conditionMet(field.showIf, known)) continue;
    visible.add(field.key);
    const value = (values[field.key] ?? "").trim();
    if (value !== "") known[field.key] = value;
  }
  return visible;
}

// Turns submitted form data into plain values. Repeated keys (checkbox groups) are joined with commas.
export function collectFormValues(formData: FormData): Record<string, string> {
  const grouped = new Map<string, string[]>();
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    grouped.set(key, [...(grouped.get(key) ?? []), value]);
  }
  const values: Record<string, string> = Object.create(null);
  for (const [key, parts] of grouped) values[key] = parts.join(",");
  return values;
}

export function displayValue(field: FieldDef, value: string): string {
  switch (field.type) {
    case "yesno":
      return value === "Y" ? "Yes" : "No";
    case "ack":
      return "Agreed";
    case "multi":
      return value.split(",").join(", ");
    default:
      return value;
  }
}
