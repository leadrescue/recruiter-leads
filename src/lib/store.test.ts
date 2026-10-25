import { beforeEach, describe, expect, test } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { loadKey } from "@/lib/crypto";
import { createStore, openDatabase, type Store } from "@/lib/store";

const key = loadKey("c".repeat(64));
const answers = {
  lastName: "Alequin",
  firstName: "George",
  email: "george@example.com",
  dateOfBirth: "1999-03-14",
};

let db: DatabaseSync;
let store: Store;

beforeEach(() => {
  db = openDatabase(":memory:");
  store = createStore(db, key);
});

async function twoRecruiters() {
  const a = await store.createRecruiter({
    name: "Alice",
    email: "alice@example.com",
    slug: "alice",
    password: "alice-password-1",
    role: "recruiter",
  });
  const b = await store.createRecruiter({
    name: "Bob",
    email: "bob@example.com",
    slug: "bob",
    password: "bob-password-12",
    role: "recruiter",
  });
  return { a, b };
}

describe("recruiters", () => {
  test("creates a recruiter and finds it by slug", async () => {
    const { a } = await twoRecruiters();
    expect(store.getRecruiterBySlug("alice")?.id).toBe(a.id);
    expect(store.getRecruiterBySlug("nobody")).toBeUndefined();
  });

  test("never returns the password hash from public lookups", async () => {
    await twoRecruiters();
    const found = store.getRecruiterBySlug("alice") as unknown as Record<string, unknown>;
    expect(found.passwordHash).toBeUndefined();
  });

  test("rejects a duplicate slug or email", async () => {
    await twoRecruiters();
    await expect(
      store.createRecruiter({
        name: "Other",
        email: "other@example.com",
        slug: "alice",
        password: "other-password-1",
        role: "recruiter",
      }),
    ).rejects.toThrow();
  });

  test("rejects an unsafe slug", async () => {
    await expect(
      store.createRecruiter({
        name: "X",
        email: "x@example.com",
        slug: "../etc",
        password: "x-password-123",
        role: "recruiter",
      }),
    ).rejects.toThrow(/slug/);
  });

  test("rejects a short password", async () => {
    await expect(
      store.createRecruiter({
        name: "X",
        email: "x@example.com",
        slug: "xxx",
        password: "short",
        role: "recruiter",
      }),
    ).rejects.toThrow(/password/);
  });

  test("authenticates with the right password only", async () => {
    await twoRecruiters();
    expect((await store.authenticate("alice@example.com", "alice-password-1"))?.slug).toBe("alice");
    expect(await store.authenticate("alice@example.com", "nope-nope-nope")).toBeUndefined();
    expect(await store.authenticate("ghost@example.com", "alice-password-1")).toBeUndefined();
  });
});

describe("leads", () => {
  test("stores answers encrypted at rest", async () => {
    const { a } = await twoRecruiters();
    store.insertLead(a.id, answers);
    const raw = db.prepare("SELECT * FROM leads").get() as Record<string, unknown>;
    expect(JSON.stringify(raw)).not.toContain("Alequin");
    expect(JSON.stringify(raw)).not.toContain("george@example.com");
  });

  test("a recruiter lists only their own leads", async () => {
    const { a, b } = await twoRecruiters();
    store.insertLead(a.id, answers);
    store.insertLead(b.id, { ...answers, firstName: "Other" });
    const list = store.listLeads(a.id);
    expect(list).toHaveLength(1);
    expect(list[0].answers.firstName).toBe("George");
  });

  test("a recruiter cannot read another recruiter's lead by id", async () => {
    const { a, b } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    expect(store.getLead(lead.id, a.id)?.answers.lastName).toBe("Alequin");
    expect(store.getLead(lead.id, b.id)).toBeUndefined();
  });

  test("an admin can read any lead", async () => {
    const { a } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    expect(store.getLead(lead.id, "admin-id", { admin: true })).toBeDefined();
  });

  test("lists newest first", async () => {
    const { a } = await twoRecruiters();
    store.insertLead(a.id, { ...answers, firstName: "First" }, "2026-01-01T00:00:00.000Z");
    store.insertLead(a.id, { ...answers, firstName: "Second" }, "2026-02-01T00:00:00.000Z");
    expect(store.listLeads(a.id).map((l) => l.answers.firstName)).toEqual(["Second", "First"]);
  });

  test("updates status and notes only for the owner", async () => {
    const { a, b } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    expect(store.updateLead(lead.id, b.id, { status: "contacted" })).toBe(false);
    expect(store.updateLead(lead.id, a.id, { status: "contacted", notes: "Called back" })).toBe(true);
    const updated = store.getLead(lead.id, a.id);
    expect(updated?.status).toBe("contacted");
    expect(updated?.notes).toBe("Called back");
  });

  test("rejects an unknown status", async () => {
    const { a } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    expect(() => store.updateLead(lead.id, a.id, { status: "bogus" as never })).toThrow();
  });

  test("deletes only for the owner", async () => {
    const { a, b } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    expect(store.deleteLead(lead.id, b.id)).toBe(false);
    expect(store.deleteLead(lead.id, a.id)).toBe(true);
    expect(store.listLeads(a.id)).toHaveLength(0);
  });
});

describe("listRecruiterSummaries", () => {
  test("lists every recruiter with their lead count", async () => {
    const { a, b } = await twoRecruiters();
    store.insertLead(a.id, answers);
    store.insertLead(a.id, answers);
    const summaries = store.listRecruiterSummaries();
    expect(summaries.map((s) => [s.slug, s.leadCount])).toEqual([
      ["alice", 2],
      ["bob", 0],
    ]);
    expect(summaries.find((s) => s.id === b.id)?.leadCount).toBe(0);
  });

  test("never exposes password hashes or lead contents", async () => {
    const { a } = await twoRecruiters();
    store.insertLead(a.id, answers);
    const raw = JSON.stringify(store.listRecruiterSummaries());
    expect(raw).not.toContain("scrypt");
    expect(raw).not.toContain("Alequin");
    expect(raw).not.toContain("george@example.com");
  });

  test("is empty when there are no recruiters", () => {
    expect(store.listRecruiterSummaries()).toEqual([]);
  });
});

describe("sessions", () => {
  test("a session token resolves to its recruiter", async () => {
    const { a } = await twoRecruiters();
    const token = store.createSession(a.id);
    expect(store.getSessionRecruiter(token)?.id).toBe(a.id);
  });

  test("stores only a hash of the token", async () => {
    const { a } = await twoRecruiters();
    const token = store.createSession(a.id);
    const raw = JSON.stringify(db.prepare("SELECT * FROM sessions").all());
    expect(raw).not.toContain(token);
  });

  test("an expired session does not resolve", async () => {
    const { a } = await twoRecruiters();
    const token = store.createSession(a.id, -1000);
    expect(store.getSessionRecruiter(token)).toBeUndefined();
  });

  test("a deleted session does not resolve", async () => {
    const { a } = await twoRecruiters();
    const token = store.createSession(a.id);
    store.deleteSession(token);
    expect(store.getSessionRecruiter(token)).toBeUndefined();
  });

  test("an unknown token does not resolve", () => {
    expect(store.getSessionRecruiter("nope")).toBeUndefined();
  });
});
