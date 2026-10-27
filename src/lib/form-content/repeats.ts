import type { FieldDef, RepeatSet } from "@/lib/form-types";
import { range } from "./shared";

// Groups of questions that repeat, such as residences or jobs. `max` is how many the form has room for, `min` is how many
// are always shown (and cannot be removed). Keys of the fields inside are permanent, so never renumber a slot.
export const REPEAT_SETS: Readonly<Record<string, RepeatSet>> = {
  residence: { id: "residence", noun: "residence", min: 1, max: 4 },
  job: { id: "job", noun: "job", min: 1, max: 4 },
  service: { id: "service", noun: "period of service", min: 1, max: 2 },
  visit: { id: "visit", noun: "foreign country visit", min: 1, max: 3 },
  school: { id: "school", noun: "school", min: 1, max: 3 },
  relative: { id: "relative", noun: "relative", min: 1, max: 6 },
  prevName: { id: "prevName", noun: "previous name", min: 1, max: 3 },
  // All three references are required, so all three are always shown.
  reference: { id: "reference", noun: "reference", min: 3, max: 3 },
  charge: { id: "charge", noun: "charge", min: 1, max: 7 },
  alias: { id: "alias", noun: "name", min: 1, max: 2 },
};

// Builds every slot of a repeated group and marks each field with the slot it belongs to.
export function slots(setId: string, build: (index: number) => readonly FieldDef[]): FieldDef[] {
  const set = REPEAT_SETS[setId];
  return range(set.max).flatMap((index) => build(index).map((field) => ({ ...field, slot: { set: setId, index } })));
}
