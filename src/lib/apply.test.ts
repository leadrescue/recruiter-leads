import { beforeEach, describe, expect, test } from "vitest";
import { processApplication } from "@/lib/apply";
import { loadKey } from "@/lib/crypto";
import { FIELDS } from "@/lib/form-schema";
import { HONEYPOT_FIELD } from "@/lib/honeypot";
import { createRateLimiter } from "@/lib/rate-limit";
import { createStore, openDatabase, type Store } from "@/lib/store";

function validRaw(): Record<string, string> {
  const raw: Record<string, string> = {};
  for (const field of FIELDS) {
    if (!field.required) continue;
    if (field.type === "date") raw[field.key] = "1999-03-14";
    else if (field.type === "email") raw[field.key] = "test@example.com";
    else if (field.type === "tel") raw[field.key] = "305-555-0100";
    else if (field.type === "number") raw[field.key] = "1";
    else if (field.type === "select" || field.type === "radio") raw[field.key] = field.options?.[0] ?? "";
    else if (field.type === "yesno") raw[field.key] = "N";
    else if (field.type === "ack") raw[field.key] = "Y";
    else raw[field.key] = "Test";
  }
  return raw;
}

let store: Store;
let aliceId: string;

beforeEach(async () => {
  store = createStore(openDatabase(":memory:"), loadKey("e".repeat(64)));
  aliceId = (
    await store.createRecruiter({
      name: "Alice",
      email: "alice@example.com",
      slug: "alice",
      password: "alice-password-1",
      role: "recruiter",
    })
  ).id;
});

const deps = (limiter = createRateLimiter({ max: 10, windowMs: 60_000 }), address = "203.0.113.9") => ({
  store,
  limiter,
  address,
});

describe("processApplication", () => {
  test("stores a valid application and reports the stored lead", () => {
    const outcome = processApplication(deps(), "alice", validRaw());
    expect(outcome.kind).toBe("stored");
    if (outcome.kind === "stored") {
      expect(outcome.slug).toBe("alice");
      expect(store.leadExists(outcome.leadId, aliceId)).toBe(true);
    }
  });

  test("reports an unknown recruiter link", () => {
    expect(processApplication(deps(), "nobody", validRaw()).kind).toBe("unknown-recruiter");
  });

  test("returns the errors for an invalid application and stores nothing", () => {
    const outcome = processApplication(deps(), "alice", {});
    expect(outcome.kind).toBe("invalid");
    if (outcome.kind === "invalid") expect(Object.keys(outcome.errors).length).toBeGreaterThan(10);
    expect(store.listLeads(aliceId)).toHaveLength(0);
  });
});

describe("rate limiting", () => {
  test("a submission that fails validation does not use up the limit", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    for (let i = 0; i < 25; i++) {
      expect(processApplication(deps(limiter), "alice", {}).kind).toBe("invalid");
    }
    expect(processApplication(deps(limiter), "alice", validRaw()).kind).toBe("stored");
  });

  test("stored submissions are limited per address", () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 60_000 });
    const kinds = [1, 2, 3].map(() => processApplication(deps(limiter), "alice", validRaw()).kind);
    expect(kinds).toEqual(["stored", "stored", "rate-limited"]);
    expect(store.listLeads(aliceId)).toHaveLength(2);
  });

  test("another address has its own allowance", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    expect(processApplication(deps(limiter, "203.0.113.1"), "alice", validRaw()).kind).toBe("stored");
    expect(processApplication(deps(limiter, "203.0.113.1"), "alice", validRaw()).kind).toBe("rate-limited");
    expect(processApplication(deps(limiter, "203.0.113.2"), "alice", validRaw()).kind).toBe("stored");
  });

  test("keys the limit by address and recruiter link", () => {
    const keys: string[] = [];
    const limiter = { check: (key: string) => (keys.push(key), true) };
    processApplication({ store, limiter, address: "203.0.113.9" }, "alice", validRaw());
    expect(keys).toEqual(["203.0.113.9:alice"]);
  });
});

describe("honeypot", () => {
  test("a filled honeypot is blocked, not reported as stored", () => {
    const outcome = processApplication(deps(), "alice", { ...validRaw(), [HONEYPOT_FIELD]: "http://spam.example" });
    expect(outcome.kind).toBe("blocked");
    expect(store.listLeads(aliceId)).toHaveLength(0);
  });

  test("a blocked submission does not use up the limit", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    processApplication(deps(limiter), "alice", { ...validRaw(), [HONEYPOT_FIELD]: "x" });
    expect(processApplication(deps(limiter), "alice", validRaw()).kind).toBe("stored");
  });

  test("an empty honeypot is fine", () => {
    expect(processApplication(deps(), "alice", { ...validRaw(), [HONEYPOT_FIELD]: "" }).kind).toBe("stored");
  });

  test("the field name is one browsers will not autofill", () => {
    expect(HONEYPOT_FIELD).not.toMatch(/website|url|email|name|phone|address|company|city|zip|search/i);
  });
});
