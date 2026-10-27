import { describe, expect, test } from "vitest";
import {
  FIELDS,
  SECTIONS,
  collectFormValues,
  displayValue,
  parseLeadInput,
  validateAnswers,
  visibleKeys,
  type FieldDef,
} from "@/lib/form-schema";

function sampleValue(field: FieldDef): string {
  switch (field.type) {
    case "date":
      return "1999-03-14";
    case "email":
      return "test@example.com";
    case "tel":
      return "305-555-0100";
    case "number":
      return "1";
    case "select":
    case "radio":
      return field.options?.[0] ?? "";
    case "yesno":
      return "N";
    case "ack":
      return "Y";
    default:
      return "Test";
  }
}

// Builds an answer set that satisfies every required field that is visible, following the same order as the engine.
function validAnswers(overrides: Record<string, string> = {}): Record<string, string> {
  const answers: Record<string, string> = { ...overrides };
  for (const field of FIELDS) {
    if (!field.required || field.key in answers) continue;
    answers[field.key] = sampleValue(field);
  }
  return answers;
}

const keyOf = (partial: string) => {
  const found = FIELDS.find((f) => f.key === partial);
  if (!found) throw new Error(`missing field ${partial}`);
  return found;
};

describe("form definition", () => {
  test("every field key is unique", () => {
    const keys = FIELDS.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("every field belongs to a section and sections have fields", () => {
    const ids = new Set(SECTIONS.map((s) => s.id));
    expect(ids.size).toBe(SECTIONS.length);
    for (const section of SECTIONS) expect(section.fields.length).toBeGreaterThan(0);
    for (const field of FIELDS) expect(ids.has(field.section)).toBe(true);
  });

  test("choice fields always have options", () => {
    for (const field of FIELDS) {
      if (["select", "radio", "multi"].includes(field.type)) {
        expect(field.options?.length, field.key).toBeGreaterThan(0);
      }
    }
  });

  test("conditions only point at fields that come earlier", () => {
    const seen = new Set<string>();
    for (const field of FIELDS) {
      const c = field.showIf;
      if (c) {
        const refs = "equals" in c ? [c.key] : "filled" in c ? [c.filled] : c.anyYes;
        for (const ref of refs) expect(seen.has(ref), `${field.key} -> ${ref}`).toBe(true);
      }
      seen.add(field.key);
    }
  });

  test("never asks for ID numbers online", () => {
    const banned = /\bssn\b|social security|driver|passport number|selective service number|alien registration/i;
    for (const field of FIELDS) {
      expect(banned.test(`${field.key} ${field.label}`), `${field.key}: ${field.label}`).toBe(false);
    }
  });

  test("covers the full questionnaire", () => {
    const yesNo = FIELDS.filter((f) => f.type === "yesno");
    expect(yesNo.length).toBeGreaterThan(250);
    for (const id of ["medical", "moral", "residences", "employment", "family", "spouse", "references"]) {
      expect(SECTIONS.some((s) => s.id === id), id).toBe(true);
    }
  });
});

describe("validateAnswers", () => {
  test("accepts a complete submission", () => {
    const result = validateAnswers(validAnswers({ lastName: "  Alequin ", gender: "Male" }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.lastName).toBe("Alequin");
  });

  test("keeps the legacy parseLeadInput entry point", () => {
    expect(parseLeadInput(validAnswers()).ok).toBe(true);
    expect(parseLeadInput(null).ok).toBe(false);
  });

  test("reports required fields, including yes/no answers and agreements", () => {
    const result = validateAnswers({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      for (const key of ["lastName", "firstName", "dateOfBirth", "email", "gender", "ackInstructions", "ackFcra", "signatureName"]) {
        expect(result.errors[key], key).toBeDefined();
      }
      expect(Object.keys(result.errors).some((k) => k.startsWith("med"))).toBe(true);
    }
  });

  test("optional fields may be blank and blanks are not stored", () => {
    const result = validateAnswers(validAnswers({ middleName: "", suffix: "" }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect("middleName" in result.data).toBe(false);
    }
  });

  test("sex-specific questions are skipped for the other sex and dropped if sent", () => {
    const female = FIELDS.find((f) => f.showIf && "equals" in f.showIf && f.showIf.equals === "Female" && f.type === "yesno");
    expect(female).toBeDefined();
    const result = validateAnswers(validAnswers({ gender: "Male", [female!.key]: "Y" }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(female!.key in result.data).toBe(false);
  });

  test("sex-specific questions are required for the matching sex", () => {
    const female = FIELDS.find((f) => f.showIf && "equals" in f.showIf && f.showIf.equals === "Female" && f.type === "yesno")!;
    const answers = validAnswers({ gender: "Female" });
    delete answers[female.key];
    const result = validateAnswers(answers);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[female.key]).toBeDefined();
  });

  test("follow-up details only count when the parent answer is yes", () => {
    const detail = FIELDS.find((f) => f.type === "textarea" && f.showIf && "equals" in f.showIf && f.showIf.equals === "Y")!;
    const parentKey = (detail.showIf as { key: string }).key;
    const no = validateAnswers(validAnswers({ [parentKey]: "N", [detail.key]: "should be dropped" }));
    expect(no.ok).toBe(true);
    if (no.ok) expect(detail.key in no.data).toBe(false);
    const yes = validateAnswers(validAnswers({ [parentKey]: "Y", [detail.key]: "kept" }));
    expect(yes.ok).toBe(true);
    if (yes.ok) expect(yes.data[detail.key]).toBe("kept");
  });

  test("a repeating block's questions become required once its anchor is filled", () => {
    const base = validAnswers({ job1_employer: "Acme Corp" });
    delete base.job1_previously;
    delete base.job1_discipline;
    const missing = validateAnswers(base);
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.errors.job1_previously).toBeDefined();
    const answered = validateAnswers({ ...base, job1_previously: "N", job1_discipline: "N" });
    expect(answered.ok).toBe(true);
  });

  test("rejects an impossible date, a future birth date and a date before 1900", () => {
    expect(validateAnswers(validAnswers({ dateOfBirth: "2001-02-30" })).ok).toBe(false);
    expect(validateAnswers(validAnswers({ dateOfBirth: "2999-01-01" })).ok).toBe(false);
    expect(validateAnswers(validAnswers({ dateOfBirth: "1850-01-01" })).ok).toBe(false);
  });

  test("rejects bad choices, emails and yes/no values", () => {
    expect(validateAnswers(validAnswers({ curState: "ZZ" })).ok).toBe(false);
    expect(validateAnswers(validAnswers({ email: "not-an-email" })).ok).toBe(false);
    expect(validateAnswers(validAnswers({ med001: "maybe" })).ok).toBe(false);
    expect(validateAnswers(validAnswers({ maritalStatus: "Complicated" })).ok).toBe(false);
  });

  test("agreements must be ticked", () => {
    const result = validateAnswers(validAnswers({ ackFcra: "N" }));
    expect(result.ok).toBe(false);
  });

  test("multi-choice values must come from the list", () => {
    const multi = FIELDS.find((f) => f.type === "multi")!;
    const [first, second] = multi.options!;
    expect(validateAnswers(validAnswers({ [multi.key]: `${first},${second}` })).ok).toBe(true);
    expect(validateAnswers(validAnswers({ [multi.key]: `${first},Nonsense` })).ok).toBe(false);
  });

  test("rejects values over the length limit", () => {
    expect(validateAnswers(validAnswers({ lastName: "x".repeat(201) })).ok).toBe(false);
  });

  test("ID numbers and other unknown keys are dropped, never stored", () => {
    const result = validateAnswers(validAnswers({ ssn: "123-45-6789", driversLicense: "A123", recruiterId: "attacker", __proto__: "x" } as Record<string, string>));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(JSON.stringify(result.data)).not.toContain("123-45-6789");
      expect("recruiterId" in result.data).toBe(false);
    }
  });

  test("ignores non-string values safely", () => {
    expect(validateAnswers(validAnswers({ lastName: { $ne: 1 } as unknown as string })).ok).toBe(false);
  });

  test("can validate one section at a time", () => {
    const result = validateAnswers({}, ["personal"]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.lastName).toBeDefined();
      expect(result.errors.ackInstructions).toBeUndefined();
      expect(Object.keys(result.errors).some((k) => k.startsWith("med"))).toBe(false);
    }
  });
});

describe("references", () => {
  const REQUIRED_PARTS = ["known", "last", "first", "middle", "street", "city", "state", "zip", "relationship", "cell"];
  const OPTIONAL_PARTS = ["email", "home"];

  for (const n of [1, 2, 3]) {
    test(`reference ${n}: everything is required except the email and the home phone`, () => {
      for (const part of REQUIRED_PARTS) expect(keyOf(`ref${n}_${part}`).required, `ref${n}_${part}`).toBe(true);
      for (const part of OPTIONAL_PARTS) expect(keyOf(`ref${n}_${part}`).required, `ref${n}_${part}`).toBe(false);
    });

    test(`reference ${n}: leaving out any required part is reported`, () => {
      for (const part of REQUIRED_PARTS) {
        const answers = validAnswers();
        delete answers[`ref${n}_${part}`];
        const result = validateAnswers(answers);
        expect(result.ok, `ref${n}_${part}`).toBe(false);
        if (!result.ok) expect(result.errors[`ref${n}_${part}`], `ref${n}_${part}`).toBeDefined();
      }
    });

    test(`reference ${n}: the email and home phone may be left blank`, () => {
      const answers = validAnswers({ [`ref${n}_email`]: "", [`ref${n}_home`]: "" });
      expect(validateAnswers(answers).ok).toBe(true);
    });
  }

  test("a reference's email, when given, must still be a real email", () => {
    expect(validateAnswers(validAnswers({ ref2_email: "not-an-email" })).ok).toBe(false);
    expect(validateAnswers(validAnswers({ ref2_email: "friend@example.com" })).ok).toBe(true);
  });

  test("all three references are asked for even when the first is filled in", () => {
    const answers = validAnswers();
    for (const part of REQUIRED_PARTS) delete answers[`ref3_${part}`];
    const result = validateAnswers(answers);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const missing = Object.keys(result.errors).filter((key) => key.startsWith("ref3_"));
      expect(missing.sort()).toEqual(REQUIRED_PARTS.map((part) => `ref3_${part}`).sort());
    }
  });
});

describe("visibleKeys", () => {
  test("follows the answers the same way validation does", () => {
    const male = visibleKeys({ gender: "Male" });
    const female = visibleKeys({ gender: "Female" });
    const femaleOnly = FIELDS.find((f) => f.showIf && "equals" in f.showIf && f.showIf.equals === "Female" && f.type === "yesno")!;
    expect(male.has(femaleOnly.key)).toBe(false);
    expect(female.has(femaleOnly.key)).toBe(true);
    expect(keyOf("lastName") && male.has("lastName")).toBe(true);
  });
});

describe("collectFormValues", () => {
  test("joins repeated keys such as checkbox groups", () => {
    const form = new FormData();
    form.append("docs", "SSN card");
    form.append("docs", "DD 214");
    form.append("lastName", "Alequin");
    expect(collectFormValues(form)).toEqual({ docs: "SSN card,DD 214", lastName: "Alequin" });
  });

  test("ignores uploaded files and unusual key names", () => {
    const form = new FormData();
    form.append("file", new Blob(["x"]), "x.txt");
    form.append("constructor", "x");
    const values = collectFormValues(form);
    expect("file" in values).toBe(false);
    expect(Object.getPrototypeOf(values)).toBeNull();
  });
});

describe("displayValue", () => {
  test("shows friendly text", () => {
    expect(displayValue(keyOf("med001"), "Y")).toBe("Yes");
    expect(displayValue(keyOf("med001"), "N")).toBe("No");
    expect(displayValue(keyOf("ackFcra"), "Y")).toBe("Agreed");
    const multi = FIELDS.find((f) => f.type === "multi")!;
    expect(displayValue(multi, "a,b")).toBe("a, b");
    expect(displayValue(keyOf("lastName"), "Alequin")).toBe("Alequin");
  });
});
