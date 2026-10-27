import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { FIELDS, validateAnswers } from "@/lib/form-schema";
import { REPEAT_SETS } from "@/lib/form-content/repeats";

// Fingerprints taken before repeated groups were made expandable. Keys are stored with every submission, and the PDF and
// the dashboard read the definitions, so none of this may drift.
const KEY_COUNT = 864;
const KEYS_SHA = "771dbbb6ee511e1937f41e925a1734cfbf8ba0188424ed10a1301e8cf2c8e394";
const DEFINITIONS_SHA = "9186fbc10cc69908d35cc11b8ab692d754e018cc6e8523461dcc303f6bfe90fa";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

const MAX_SLOTS = {
  residence: 4,
  job: 4,
  service: 2,
  visit: 3,
  school: 3,
  relative: 6,
  prevName: 3,
  reference: 3,
  charge: 7,
  alias: 2,
} as const;

describe("repeated groups", () => {
  test("every field key is exactly as it was", () => {
    const keys = FIELDS.map((field) => field.key);
    expect(keys).toHaveLength(KEY_COUNT);
    expect(sha(keys.join("\n"))).toBe(KEYS_SHA);
  });

  test("nothing about the questions changed apart from marking which entry they belong to", () => {
    const withoutSlot = FIELDS.map((field) => Object.fromEntries(Object.entries(field).filter(([name]) => name !== "slot")));
    expect(sha(JSON.stringify(withoutSlot))).toBe(DEFINITIONS_SHA);
  });

  test("each repeated group keeps its maximum number of entries", () => {
    expect(Object.fromEntries(Object.values(REPEAT_SETS).map((set) => [set.id, set.max]))).toEqual(MAX_SLOTS);
    for (const set of Object.values(REPEAT_SETS)) {
      const indexes = new Set(FIELDS.filter((f) => f.slot?.set === set.id).map((f) => f.slot?.index));
      expect([...indexes].sort()).toEqual(Array.from({ length: set.max }, (_, i) => i + 1));
    }
  });

  test("every entry is one visual group: its fields share a group name, and no other fields do", () => {
    for (const set of Object.values(REPEAT_SETS)) {
      for (let index = 1; index <= set.max; index++) {
        const members = FIELDS.filter((f) => f.slot?.set === set.id && f.slot.index === index);
        const names = new Set(members.map((f) => f.group));
        expect(names.size, `${set.id} ${index}`).toBe(1);
        const [name] = names;
        expect(FIELDS.filter((f) => f.group === name && f.section === members[0].section && f.slot === undefined)).toEqual([]);
      }
    }
  });

  test("the entries of a group sit next to each other, in order, so Add can go below the last one", () => {
    for (const set of Object.values(REPEAT_SETS)) {
      const positions = FIELDS.flatMap((f, position) => (f.slot?.set === set.id ? [position] : []));
      expect(positions.at(-1)! - positions[0] + 1, set.id).toBe(positions.length);
      const order = positions.map((p) => FIELDS[p].slot!.index);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  test("an empty entry beyond the always-shown ones never blocks anything", () => {
    for (const set of Object.values(REPEAT_SETS)) {
      expect(set.min).toBeGreaterThanOrEqual(1);
      expect(set.min).toBeLessThanOrEqual(set.max);
    }
    const result = validateAnswers({});
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const blocked = FIELDS.filter((f) => f.slot && f.slot.index > REPEAT_SETS[f.slot.set].min && result.errors[f.key]);
    expect(blocked.map((f) => f.key)).toEqual([]);
  });

  test("all three references stay required and always shown", () => {
    expect(REPEAT_SETS.reference.min).toBe(3);
    const result = validateAnswers({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      for (const n of [1, 2, 3]) expect(result.errors[`ref${n}_last`]).toBe("Required");
    }
  });

  test("keys of known entries are where they always were", () => {
    const find = (key: string) => FIELDS.find((f) => f.key === key)?.slot;
    expect(find("res1_from")).toEqual({ set: "residence", index: 1 });
    expect(find("res4_refCell")).toEqual({ set: "residence", index: 4 });
    expect(find("job4_discipline")).toEqual({ set: "job", index: 4 });
    expect(find("svc2_supRank")).toEqual({ set: "service", index: 2 });
    expect(find("visit3_country")).toEqual({ set: "visit", index: 3 });
    expect(find("school3_refEmail")).toEqual({ set: "school", index: 3 });
    expect(find("relative6_pobState")).toEqual({ set: "relative", index: 6 });
    expect(find("prevName3_dates")).toEqual({ set: "prevName", index: 3 });
    expect(find("ref3_cell")).toEqual({ set: "reference", index: 3 });
    expect(find("charge7_disposition")).toEqual({ set: "charge", index: 7 });
    expect(find("alias2_to")).toEqual({ set: "alias", index: 2 });
  });
});
