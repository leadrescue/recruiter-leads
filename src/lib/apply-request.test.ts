import { beforeEach, describe, expect, test } from "vitest";
import { handleApplyRequest, MAX_BODY_BYTES } from "@/lib/apply-request";
import { loadKey } from "@/lib/crypto";
import { FIELDS } from "@/lib/form-schema";
import { HONEYPOT_FIELD } from "@/lib/honeypot";
import { createRateLimiter } from "@/lib/rate-limit";
import { createStore, openDatabase, type Store } from "@/lib/store";

function validValues(): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of FIELDS) {
    if (!field.required) continue;
    if (field.type === "date") values[field.key] = "1999-03-14";
    else if (field.type === "email") values[field.key] = "test@example.com";
    else if (field.type === "tel") values[field.key] = "305-555-0100";
    else if (field.type === "number") values[field.key] = "1";
    else if (field.type === "select" || field.type === "radio") values[field.key] = field.options?.[0] ?? "";
    else if (field.type === "yesno") values[field.key] = "N";
    else if (field.type === "ack") values[field.key] = "Y";
    else values[field.key] = "Test";
  }
  return values;
}

function request(body: unknown, headers: Record<string, string> = { "content-type": "application/json" }): Request {
  return new Request("http://localhost/api/apply/alice", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

let store: Store;
let aliceId: string;

beforeEach(async () => {
  store = createStore(openDatabase(":memory:"), loadKey("a".repeat(64)));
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

async function reply(response: Response) {
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

describe("handleApplyRequest", () => {
  test("stores a valid application and says where to go next", async () => {
    const { status, body } = await reply(await handleApplyRequest(request({ values: validValues() }), "alice", deps()));
    expect(status).toBe(200);
    expect(body.kind).toBe("stored");
    const [lead] = store.listLeads(aliceId);
    expect(body.redirectTo).toBe(`/apply/alice/thanks?ref=${lead.id}`);
  });

  test("returns the errors for an incomplete application and stores nothing", async () => {
    const { status, body } = await reply(await handleApplyRequest(request({ values: {} }), "alice", deps()));
    expect(status).toBe(422);
    expect(body.kind).toBe("invalid");
    expect(Object.keys(body.errors as object).length).toBeGreaterThan(10);
    expect(store.listLeads(aliceId)).toHaveLength(0);
  });

  test("an incomplete application does not use up the rate limit", async () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    for (let i = 0; i < 12; i++) {
      expect((await handleApplyRequest(request({ values: {} }), "alice", deps(limiter))).status).toBe(422);
    }
    expect((await handleApplyRequest(request({ values: validValues() }), "alice", deps(limiter))).status).toBe(200);
  });

  test("stored applications are rate limited per address", async () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    expect((await handleApplyRequest(request({ values: validValues() }), "alice", deps(limiter))).status).toBe(200);
    const { status, body } = await reply(await handleApplyRequest(request({ values: validValues() }), "alice", deps(limiter)));
    expect(status).toBe(429);
    expect(body.kind).toBe("rate-limited");
    expect(String(body.message)).toMatch(/too many/i);
    expect((await handleApplyRequest(request({ values: validValues() }), "alice", deps(limiter, "203.0.113.50"))).status).toBe(200);
  });

  test("a filled honeypot is blocked and nothing is stored", async () => {
    const { status, body } = await reply(
      await handleApplyRequest(request({ values: { ...validValues(), [HONEYPOT_FIELD]: "http://spam.example" } }), "alice", deps()),
    );
    expect(status).toBe(400);
    expect(body.kind).toBe("blocked");
    expect(store.listLeads(aliceId)).toHaveLength(0);
  });

  test("an unknown recruiter link is reported as not valid", async () => {
    const { status, body } = await reply(await handleApplyRequest(request({ values: validValues() }), "nobody", deps()));
    expect(status).toBe(404);
    expect(body.kind).toBe("unknown-recruiter");
    expect(String(body.message)).toMatch(/not valid/i);
  });

  test("encodes the link name in the thank-you address", async () => {
    await store.createRecruiter({
      name: "Odd",
      email: "odd@example.com",
      slug: "odd-name",
      password: "odd-password-12",
      role: "recruiter",
    });
    const { body } = await reply(await handleApplyRequest(request({ values: validValues() }), "odd-name", deps()));
    expect(String(body.redirectTo)).toMatch(/^\/apply\/odd-name\/thanks\?ref=[0-9a-f-]{36}$/);
  });

  test("only accepts JSON, which a web page on another site cannot send without permission", async () => {
    const form = request("lastName=Alequin", { "content-type": "application/x-www-form-urlencoded" });
    const { status, body } = await reply(await handleApplyRequest(form, "alice", deps()));
    expect(status).toBe(415);
    expect(body.kind).toBe("bad-request");
    expect(store.listLeads(aliceId)).toHaveLength(0);
  });

  test("accepts a JSON content type that carries a charset", async () => {
    const ok = request({ values: validValues() }, { "content-type": "application/json; charset=utf-8" });
    expect((await handleApplyRequest(ok, "alice", deps())).status).toBe(200);
  });

  test("rejects malformed JSON without crashing", async () => {
    const { status, body } = await reply(await handleApplyRequest(request("{not json"), "alice", deps()));
    expect(status).toBe(400);
    expect(body.kind).toBe("bad-request");
  });

  test("rejects a body that is not an object with values", async () => {
    for (const bad of [[], "text", 42, null, {}, { values: "nope" }, { values: [1, 2] }]) {
      const { status } = await reply(await handleApplyRequest(request(JSON.stringify(bad)), "alice", deps()));
      expect(status, JSON.stringify(bad)).toBe(400);
    }
  });

  test("rejects a body that is too large", async () => {
    const huge = JSON.stringify({ values: { lastName: "x".repeat(MAX_BODY_BYTES + 10) } });
    const { status, body } = await reply(await handleApplyRequest(request(huge), "alice", deps()));
    expect(status).toBe(413);
    expect(body.kind).toBe("bad-request");
  });

  test("ignores values that are not text instead of crashing", async () => {
    const odd = { values: { ...validValues(), lastName: { $ne: 1 }, firstName: 7, middleName: null } };
    const { status, body } = await reply(await handleApplyRequest(request(odd), "alice", deps()));
    expect(status).toBe(422);
    expect(Object.keys(body.errors as object)).toContain("lastName");
  });

  test("ID numbers and unknown keys sent along are never stored", async () => {
    const { status } = await reply(
      await handleApplyRequest(request({ values: { ...validValues(), ssn: "123-45-6789", recruiterId: "attacker" } }), "alice", deps()),
    );
    expect(status).toBe(200);
    const [lead] = store.listLeads(aliceId);
    expect(JSON.stringify(lead.answers)).not.toContain("123-45-6789");
    expect("recruiterId" in lead.answers).toBe(false);
  });

  test("replies are never cached", async () => {
    const response = await handleApplyRequest(request({ values: {} }), "alice", deps());
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toMatch(/application\/json/);
  });
});
