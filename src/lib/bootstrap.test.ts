import { beforeEach, describe, expect, test } from "vitest";
import { loadKey } from "@/lib/crypto";
import { bootstrapAdmin } from "@/lib/bootstrap";
import { createStore, openDatabase, type Store } from "@/lib/store";

const env = {
  BOOTSTRAP_ADMIN_EMAIL: "ada@example.com",
  BOOTSTRAP_ADMIN_PASSWORD: "a-strong-test-password",
  BOOTSTRAP_ADMIN_NAME: "Ada Admin",
};

let store: Store;

beforeEach(() => {
  store = createStore(openDatabase(":memory:"), loadKey("d".repeat(64)));
});

describe("bootstrapAdmin", () => {
  test("creates the first admin when there are no accounts", async () => {
    expect(await bootstrapAdmin(store, env)).toBe("created");
    const [only] = store.listRecruiterSummaries();
    expect(store.listRecruiterSummaries()).toHaveLength(1);
    expect(only.role).toBe("admin");
    expect(only.email).toBe("ada@example.com");
    expect(only.slug).toBe("ada-admin");
    expect((await store.authenticate("ada@example.com", env.BOOTSTRAP_ADMIN_PASSWORD))?.id).toBe(only.id);
  });

  test("defaults the name to Admin", async () => {
    await bootstrapAdmin(store, { ...env, BOOTSTRAP_ADMIN_NAME: undefined });
    expect(store.listRecruiterSummaries()[0].name).toBe("Admin");
  });

  test("does nothing when the email or password is missing", async () => {
    expect(await bootstrapAdmin(store, { ...env, BOOTSTRAP_ADMIN_PASSWORD: undefined })).toBe("skipped");
    expect(await bootstrapAdmin(store, { ...env, BOOTSTRAP_ADMIN_EMAIL: "" })).toBe("skipped");
    expect(await bootstrapAdmin(store, {})).toBe("skipped");
    expect(store.listRecruiterSummaries()).toHaveLength(0);
  });

  test("never adds an admin once any account exists", async () => {
    await store.createRecruiter({
      name: "Pat",
      email: "pat@example.com",
      slug: "pat",
      password: "pat-password-123",
      role: "recruiter",
    });
    expect(await bootstrapAdmin(store, env)).toBe("skipped");
    expect(store.listRecruiterSummaries().map((r) => r.email)).toEqual(["pat@example.com"]);
  });

  test("running twice does not create a second admin or reset the password", async () => {
    await bootstrapAdmin(store, env);
    expect(await bootstrapAdmin(store, { ...env, BOOTSTRAP_ADMIN_PASSWORD: "another-strong-password" })).toBe("skipped");
    expect(store.listRecruiterSummaries()).toHaveLength(1);
    expect(await store.authenticate("ada@example.com", "another-strong-password")).toBeUndefined();
  });

  test("rejects a weak password instead of creating the account", async () => {
    await expect(bootstrapAdmin(store, { ...env, BOOTSTRAP_ADMIN_PASSWORD: "short" })).rejects.toThrow(/password/);
    expect(store.listRecruiterSummaries()).toHaveLength(0);
  });
});
