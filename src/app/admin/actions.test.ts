import { beforeEach, describe, expect, test, vi } from "vitest";
import { loadKey } from "@/lib/crypto";
import { createStore, openDatabase, type Store } from "@/lib/store";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  store: undefined as unknown as Store,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/session", () => ({ requireAdmin: () => mocks.requireAdmin() }));
vi.mock("@/lib/db", () => ({ getStore: () => mocks.store }));

import { removeRecruiter } from "./actions";

const answers = { lastName: "Alequin", firstName: "George", email: "george@example.com" };

type Account = Awaited<ReturnType<Store["createRecruiter"]>>;
let admin: Account;
let alice: Account;
let bob: Account;

function form(fields: Record<string, string> = {}): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

async function account(name: string, slug: string, role: "admin" | "recruiter" = "recruiter") {
  return mocks.store.createRecruiter({
    name,
    email: `${slug}@example.com`,
    slug,
    password: `${slug}-password-12`,
    role,
  });
}

beforeEach(async () => {
  mocks.store = createStore(openDatabase(":memory:"), loadKey("f".repeat(64)));
  admin = await account("Ada Admin", "ada", "admin");
  alice = await account("Alice", "alice");
  bob = await account("Bob", "bob");
  mocks.requireAdmin.mockReset();
  mocks.requireAdmin.mockResolvedValue(admin);
});

describe("removeRecruiter action", () => {
  test("only admins can do it: the check runs on the server before anything is touched", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    mocks.store.insertLead(alice.id, answers);
    await expect(removeRecruiter(alice.id, {}, form({ reassignTo: bob.id }))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.store.getRecruiterBySlug("alice")).toBeDefined();
    expect(mocks.store.listLeads(alice.id)).toHaveLength(1);
    expect(mocks.store.listLeads(bob.id)).toHaveLength(0);
  });

  test("a signed-out visitor cannot do it either", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT /login"));
    await expect(removeRecruiter(alice.id, {}, form())).rejects.toThrow("NEXT_REDIRECT /login");
    expect(mocks.store.getRecruiterBySlug("alice")).toBeDefined();
  });

  test("removes a recruiter with no leads and goes back to the admin page with a notice", async () => {
    await expect(removeRecruiter(alice.id, {}, form())).rejects.toThrow("NEXT_REDIRECT /admin?removed=Alice&moved=0");
    expect(mocks.store.getRecruiterBySlug("alice")).toBeUndefined();
  });

  test("their application link stops working", async () => {
    await expect(removeRecruiter(alice.id, {}, form())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.store.getRecruiterBySlug("alice")).toBeUndefined();
  });

  test("signs the removed recruiter out", async () => {
    const token = mocks.store.createSession(alice.id);
    await expect(removeRecruiter(alice.id, {}, form())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.store.getSessionRecruiter(token)).toBeUndefined();
  });

  test("an admin cannot remove their own account", async () => {
    const result = await removeRecruiter(admin.id, {}, form());
    expect(result.error).toMatch(/own account/);
    expect(mocks.store.getRecruiterBySlug("ada")).toBeDefined();
  });

  test("when the recruiter has leads it asks what to do instead of deleting them", async () => {
    mocks.store.insertLead(alice.id, answers);
    mocks.store.insertLead(alice.id, answers);
    const result = await removeRecruiter(alice.id, {}, form());
    expect(result.error).toMatch(/2 applications/);
    expect(result.error).toMatch(/move them|reassign/i);
    expect(mocks.store.getRecruiterBySlug("alice")).toBeDefined();
    expect(mocks.store.listLeads(alice.id)).toHaveLength(2);
  });

  test("a refusal carries the current number of applications, so the page can catch up", async () => {
    mocks.store.insertLead(alice.id, answers);
    mocks.store.insertLead(alice.id, answers);
    expect((await removeRecruiter(alice.id, {}, form())).leadCount).toBe(2);

    mocks.store.insertLead(alice.id, answers);
    expect((await removeRecruiter(alice.id, {}, form({ reassignTo: alice.id }))).leadCount).toBe(3);
  });

  test("reassigns the leads when another recruiter is chosen", async () => {
    mocks.store.insertLead(alice.id, answers);
    mocks.store.insertLead(alice.id, answers);
    await expect(removeRecruiter(alice.id, {}, form({ reassignTo: bob.id }))).rejects.toThrow(
      "NEXT_REDIRECT /admin?removed=Alice&moved=2&to=Bob",
    );
    expect(mocks.store.getRecruiterBySlug("alice")).toBeUndefined();
    expect(mocks.store.listLeads(bob.id)).toHaveLength(2);
  });

  test("cannot move leads to someone who does not exist, and nothing is removed", async () => {
    mocks.store.insertLead(alice.id, answers);
    const result = await removeRecruiter(
      alice.id,
      {},
      form({ reassignTo: "00000000-0000-0000-0000-000000000000" }),
    );
    expect(result.error).toMatch(/another recruiter/i);
    expect(mocks.store.getRecruiterBySlug("alice")).toBeDefined();
    expect(mocks.store.listLeads(alice.id)).toHaveLength(1);
  });

  test("cannot move leads to the recruiter being removed", async () => {
    mocks.store.insertLead(alice.id, answers);
    const result = await removeRecruiter(alice.id, {}, form({ reassignTo: alice.id }));
    expect(result.error).toMatch(/another recruiter/i);
    expect(mocks.store.listLeads(alice.id)).toHaveLength(1);
  });

  test("reports an account that is already gone", async () => {
    const result = await removeRecruiter("00000000-0000-0000-0000-000000000000", {}, form());
    expect(result.error).toMatch(/no longer exists/);
  });

  test("an admin can be removed by another admin", async () => {
    const second = await account("Bea Admin", "bea", "admin");
    await expect(removeRecruiter(second.id, {}, form())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.store.getRecruiterBySlug("bea")).toBeUndefined();
    expect(mocks.store.getRecruiterBySlug("ada")).toBeDefined();
  });
});
