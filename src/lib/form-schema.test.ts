import { describe, expect, test } from "vitest";
import { FIELDS, parseLeadInput } from "@/lib/form-schema";

const valid = {
  lastName: "  Alequin ",
  firstName: "George",
  middleName: "",
  suffix: "",
  dateOfBirth: "1999-03-14",
  cityOfBirth: "Miami",
  countyOfBirth: "",
  stateOfBirth: "FL",
  countryOfBirth: "United States",
  email: "george@example.com",
  phone: "305-555-0100",
};

describe("parseLeadInput", () => {
  test("accepts a valid submission and trims values", () => {
    const result = parseLeadInput(valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.lastName).toBe("Alequin");
  });

  test("reports every missing required field", () => {
    const result = parseLeadInput({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.lastName).toBeDefined();
      expect(result.errors.firstName).toBeDefined();
      expect(result.errors.dateOfBirth).toBeDefined();
      expect(result.errors.email).toBeDefined();
    }
  });

  test("optional fields may be blank", () => {
    const result = parseLeadInput({ ...valid, middleName: "", stateOfBirth: "" });
    expect(result.ok).toBe(true);
  });

  test("rejects an impossible date", () => {
    const result = parseLeadInput({ ...valid, dateOfBirth: "2001-02-30" });
    expect(result.ok).toBe(false);
  });

  test("rejects a future date of birth", () => {
    const result = parseLeadInput({ ...valid, dateOfBirth: "2999-01-01" });
    expect(result.ok).toBe(false);
  });

  test("rejects a date before 1900", () => {
    const result = parseLeadInput({ ...valid, dateOfBirth: "1850-01-01" });
    expect(result.ok).toBe(false);
  });

  test("rejects a state that is not in the list", () => {
    const result = parseLeadInput({ ...valid, stateOfBirth: "ZZ" });
    expect(result.ok).toBe(false);
  });

  test("rejects an invalid email", () => {
    const result = parseLeadInput({ ...valid, email: "not-an-email" });
    expect(result.ok).toBe(false);
  });

  test("rejects values over the length limit", () => {
    const result = parseLeadInput({ ...valid, lastName: "x".repeat(201) });
    expect(result.ok).toBe(false);
  });

  test("drops unknown keys", () => {
    const result = parseLeadInput({ ...valid, recruiterId: "attacker" });
    expect(result.ok).toBe(true);
    if (result.ok) expect("recruiterId" in result.data).toBe(false);
  });

  test("ignores non-string values safely", () => {
    const result = parseLeadInput({ ...valid, lastName: { $ne: 1 } });
    expect(result.ok).toBe(false);
  });
});

describe("FIELDS", () => {
  test("every key is unique", () => {
    const keys = FIELDS.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
