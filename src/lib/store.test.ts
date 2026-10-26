import { beforeEach, describe, expect, test } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { encrypt, loadKey } from "@/lib/crypto";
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

describe("removeRecruiter", () => {
  async function withAdmin() {
    const admin = await store.createRecruiter({
      name: "Ada Admin",
      email: "ada@example.com",
      slug: "ada",
      password: "ada-password-12",
      role: "admin",
    });
    const { a, b } = await twoRecruiters();
    return { admin, a, b };
  }

  test("removes a recruiter who has no leads", async () => {
    const { admin, a } = await withAdmin();
    const result = store.removeRecruiter(a.id, { actingAdminId: admin.id });
    expect(result).toMatchObject({ ok: true, reassigned: 0 });
    expect(store.getRecruiterBySlug("alice")).toBeUndefined();
    expect(store.listRecruiterSummaries().map((r) => r.slug)).toEqual(["ada", "bob"]);
  });

  test("their application link stops working and the account can no longer sign in", async () => {
    const { admin, a } = await withAdmin();
    store.removeRecruiter(a.id, { actingAdminId: admin.id });
    expect(store.getRecruiterBySlug("alice")).toBeUndefined();
    expect(await store.authenticate("alice@example.com", "alice-password-1")).toBeUndefined();
  });

  test("signs the removed recruiter out everywhere, and nobody else", async () => {
    const { admin, a, b } = await withAdmin();
    const aliceBrowser = store.createSession(a.id);
    const aliceOtherDevice = store.createSession(a.id);
    const bobBrowser = store.createSession(b.id);
    store.removeRecruiter(a.id, { actingAdminId: admin.id });
    expect(store.getSessionRecruiter(aliceBrowser)).toBeUndefined();
    expect(store.getSessionRecruiter(aliceOtherDevice)).toBeUndefined();
    expect(store.getSessionRecruiter(bobBrowser)?.id).toBe(b.id);
  });

  test("refuses to remove a recruiter who has leads unless they are reassigned, and deletes nothing", async () => {
    const { admin, a } = await withAdmin();
    store.insertLead(a.id, answers);
    store.insertLead(a.id, answers);
    const result = store.removeRecruiter(a.id, { actingAdminId: admin.id });
    expect(result).toEqual({ ok: false, reason: "has-leads", leadCount: 2 });
    expect(store.getRecruiterBySlug("alice")).toBeDefined();
    expect(store.listLeads(a.id)).toHaveLength(2);
  });

  test("reassigning moves every lead to the other recruiter, untouched", async () => {
    const { admin, a, b } = await withAdmin();
    const first = store.insertLead(a.id, { ...answers, firstName: "First" }, "2026-01-01T00:00:00.000Z");
    store.insertLead(a.id, { ...answers, firstName: "Second" }, "2026-02-01T00:00:00.000Z");
    store.updateLead(first.id, a.id, { status: "contacted", notes: "Called back" });
    store.insertLead(b.id, { ...answers, firstName: "Bobs" });

    const result = store.removeRecruiter(a.id, { actingAdminId: admin.id, reassignToId: b.id });
    expect(result).toMatchObject({ ok: true, reassigned: 2 });
    expect(store.getRecruiterBySlug("alice")).toBeUndefined();

    const bobsLeads = store.listLeads(b.id);
    expect(bobsLeads.map((l) => l.answers.firstName).sort()).toEqual(["Bobs", "First", "Second"]);
    expect(store.getLead(first.id, b.id)).toMatchObject({ status: "contacted", notes: "Called back" });
  });

  test("leads that cannot be decrypted are moved too, not lost", async () => {
    const { admin, a, b } = await withAdmin();
    const bad = store.insertLead(a.id, answers);
    db.prepare("UPDATE leads SET payload_enc = ? WHERE id = ?").run("v1:AAAA", bad.id);
    store.removeRecruiter(a.id, { actingAdminId: admin.id, reassignToId: b.id });
    expect(store.listLeadReport(b.id).unreadable.map((l) => l.id)).toEqual([bad.id]);
  });

  test("rejects a reassignment target that does not exist or is the same recruiter", async () => {
    const { admin, a } = await withAdmin();
    store.insertLead(a.id, answers);
    expect(store.removeRecruiter(a.id, { actingAdminId: admin.id, reassignToId: a.id })).toMatchObject({
      ok: false,
      reason: "invalid-target",
    });
    expect(
      store.removeRecruiter(a.id, { actingAdminId: admin.id, reassignToId: "00000000-0000-0000-0000-000000000000" }),
    ).toMatchObject({ ok: false, reason: "invalid-target" });
    expect(store.listLeads(a.id)).toHaveLength(1);
    expect(store.getRecruiterBySlug("alice")).toBeDefined();
  });

  test("an admin cannot remove their own account", async () => {
    const { admin } = await withAdmin();
    expect(store.removeRecruiter(admin.id, { actingAdminId: admin.id })).toMatchObject({ ok: false, reason: "self" });
    expect(store.getRecruiterBySlug("ada")).toBeDefined();
  });

  test("the last admin cannot be removed", async () => {
    const { admin, a } = await withAdmin();
    // Even if someone other than the admin asks (for example a stale session), the only admin stays.
    expect(store.removeRecruiter(admin.id, { actingAdminId: a.id })).toMatchObject({ ok: false, reason: "last-admin" });
    expect(store.getRecruiterBySlug("ada")).toBeDefined();
  });

  test("an admin can be removed while another admin remains", async () => {
    const { admin } = await withAdmin();
    const second = await store.createRecruiter({
      name: "Bea Admin",
      email: "bea@example.com",
      slug: "bea",
      password: "bea-password-12",
      role: "admin",
    });
    expect(store.removeRecruiter(second.id, { actingAdminId: admin.id })).toMatchObject({ ok: true });
    expect(store.getRecruiterBySlug("bea")).toBeUndefined();
    expect(store.getRecruiterBySlug("ada")).toBeDefined();
  });

  test("an account that does not exist is reported as not found", async () => {
    const { admin } = await withAdmin();
    expect(store.removeRecruiter("00000000-0000-0000-0000-000000000000", { actingAdminId: admin.id })).toMatchObject({
      ok: false,
      reason: "not-found",
    });
  });

  test("leaves other recruiters and their leads alone", async () => {
    const { admin, a, b } = await withAdmin();
    const bobLead = store.insertLead(b.id, answers);
    store.removeRecruiter(a.id, { actingAdminId: admin.id });
    expect(store.getLead(bobLead.id, b.id)?.answers.lastName).toBe("Alequin");
    expect((await store.authenticate("bob@example.com", "bob-password-12"))?.id).toBe(b.id);
  });

  test("the email and link name can be used again afterwards", async () => {
    const { admin, a } = await withAdmin();
    store.removeRecruiter(a.id, { actingAdminId: admin.id });
    const again = await store.createRecruiter({
      name: "Alice Again",
      email: "alice@example.com",
      slug: "alice",
      password: "alice-new-pass-1",
      role: "recruiter",
    });
    expect(store.getRecruiterBySlug("alice")?.id).toBe(again.id);
  });
});

describe("resetPassword", () => {
  test("the new password works and the old one stops working", async () => {
    const { a } = await twoRecruiters();
    expect(await store.resetPassword(a.id, "a-brand-new-password")).toBe(true);
    expect((await store.authenticate("alice@example.com", "a-brand-new-password"))?.id).toBe(a.id);
    expect(await store.authenticate("alice@example.com", "alice-password-1")).toBeUndefined();
  });

  test("returns false for an account that does not exist", async () => {
    expect(await store.resetPassword("00000000-0000-0000-0000-000000000000", "a-brand-new-password")).toBe(false);
  });

  test("rejects a password that is too short and keeps the old one", async () => {
    const { a } = await twoRecruiters();
    await expect(store.resetPassword(a.id, "short")).rejects.toThrow(/password/);
    expect((await store.authenticate("alice@example.com", "alice-password-1"))?.id).toBe(a.id);
  });

  test("signs the recruiter out everywhere, but nobody else", async () => {
    const { a, b } = await twoRecruiters();
    const aliceBrowser = store.createSession(a.id);
    const aliceOtherDevice = store.createSession(a.id);
    const bobBrowser = store.createSession(b.id);
    await store.resetPassword(a.id, "a-brand-new-password");
    expect(store.getSessionRecruiter(aliceBrowser)).toBeUndefined();
    expect(store.getSessionRecruiter(aliceOtherDevice)).toBeUndefined();
    expect(store.getSessionRecruiter(bobBrowser)?.id).toBe(b.id);
  });

  test("changes nothing but the password", async () => {
    const { a, b } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    await store.resetPassword(a.id, "a-brand-new-password");
    expect(store.getRecruiterBySlug("alice")).toMatchObject({ id: a.id, email: "alice@example.com", name: "Alice", role: "recruiter" });
    expect(store.getLead(lead.id, a.id)?.answers.lastName).toBe("Alequin");
    expect((await store.authenticate("bob@example.com", "bob-password-12"))?.id).toBe(b.id);
  });
});

describe("unreadable leads", () => {
  const damage = (id: string, column: string, value: string) =>
    db.prepare(`UPDATE leads SET ${column} = ? WHERE id = ?`).run(value, id);

  test("one damaged lead does not hide the others", async () => {
    const { a } = await twoRecruiters();
    const first = store.insertLead(a.id, { ...answers, firstName: "First" }, "2026-01-01T00:00:00.000Z");
    const bad = store.insertLead(a.id, { ...answers, firstName: "Bad" }, "2026-02-01T00:00:00.000Z");
    const last = store.insertLead(a.id, { ...answers, firstName: "Last" }, "2026-03-01T00:00:00.000Z");
    damage(bad.id, "payload_enc", "v1:AAAA");
    expect(store.listLeads(a.id).map((l) => l.id)).toEqual([last.id, first.id]);
  });

  test("a payload that decrypts but is not JSON is skipped too", async () => {
    const { a } = await twoRecruiters();
    const good = store.insertLead(a.id, answers);
    const bad = store.insertLead(a.id, answers);
    damage(bad.id, "payload_enc", encrypt("this is not JSON {", key));
    expect(store.listLeads(a.id).map((l) => l.id)).toEqual([good.id]);
  });

  test("a damaged note does not hide the lead list either", async () => {
    const { a } = await twoRecruiters();
    const good = store.insertLead(a.id, answers);
    const bad = store.insertLead(a.id, answers);
    damage(bad.id, "notes_enc", "v1:AAAA");
    expect(store.listLeads(a.id).map((l) => l.id)).toEqual([good.id]);
  });

  test("the report says which leads could not be read", async () => {
    const { a } = await twoRecruiters();
    const good = store.insertLead(a.id, answers, "2026-01-01T00:00:00.000Z");
    const bad = store.insertLead(a.id, answers, "2026-02-01T00:00:00.000Z");
    damage(bad.id, "payload_enc", "v1:AAAA");
    const report = store.listLeadReport(a.id);
    expect(report.leads.map((l) => l.id)).toEqual([good.id]);
    expect(report.unreadable).toEqual([{ id: bad.id, createdAt: "2026-02-01T00:00:00.000Z" }]);
  });

  test("the report is clean when every lead is readable", async () => {
    const { a } = await twoRecruiters();
    store.insertLead(a.id, answers);
    expect(store.listLeadReport(a.id).unreadable).toEqual([]);
  });

  test("a damaged lead never leaks into another recruiter's report", async () => {
    const { a, b } = await twoRecruiters();
    const bad = store.insertLead(a.id, answers);
    damage(bad.id, "payload_enc", "v1:AAAA");
    expect(store.listLeadReport(b.id).unreadable).toEqual([]);
  });
});

describe("leadExists", () => {
  test("is true only for the owner's own lead", async () => {
    const { a, b } = await twoRecruiters();
    const lead = store.insertLead(a.id, answers);
    expect(store.leadExists(lead.id, a.id)).toBe(true);
    expect(store.leadExists(lead.id, b.id)).toBe(false);
    expect(store.leadExists("00000000-0000-0000-0000-000000000000", a.id)).toBe(false);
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
