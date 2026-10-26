import { describe, expect, test } from "vitest";
import {
  decrypt,
  encrypt,
  generateTemporaryPassword,
  hashPassword,
  loadKey,
  newToken,
  sha256,
  verifyPassword,
} from "@/lib/crypto";

const key = loadKey("a".repeat(64));

describe("loadKey", () => {
  test("throws when the key is missing", () => {
    expect(() => loadKey(undefined)).toThrow(/APP_ENCRYPTION_KEY/);
  });

  test("throws when the key is not 32 bytes of hex", () => {
    expect(() => loadKey("abcd")).toThrow(/64 hex/);
    expect(() => loadKey("z".repeat(64))).toThrow(/64 hex/);
  });

  test("returns a 32 byte buffer for a valid key", () => {
    expect(key.length).toBe(32);
  });
});

describe("encrypt / decrypt", () => {
  test("round-trips text, including non-ASCII", () => {
    const text = JSON.stringify({ name: "Łukasz Żółć", ssn: "123-45-6789" });
    expect(decrypt(encrypt(text, key), key)).toBe(text);
  });

  test("produces different ciphertext each time", () => {
    expect(encrypt("same", key)).not.toBe(encrypt("same", key));
  });

  test("does not contain the plaintext", () => {
    expect(encrypt("Sensitive Name", key)).not.toContain("Sensitive");
  });

  test("rejects tampered ciphertext", () => {
    const blob = encrypt("hello", key);
    const raw = Buffer.from(blob.slice(3), "base64");
    raw[raw.length - 1] ^= 0xff;
    expect(() => decrypt("v1:" + raw.toString("base64"), key)).toThrow();
  });

  test("rejects the wrong key", () => {
    const other = loadKey("b".repeat(64));
    expect(() => decrypt(encrypt("hello", key), other)).toThrow();
  });

  test("rejects an unknown format", () => {
    expect(() => decrypt("nope", key)).toThrow(/format/);
  });
});

describe("passwords", () => {
  test("verifies the right password and rejects the wrong one", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
  });

  test("salts each hash", async () => {
    expect(await hashPassword("pw-pw-pw-pw")).not.toBe(
      await hashPassword("pw-pw-pw-pw"),
    );
  });

  test("rejects a malformed stored hash instead of throwing", async () => {
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
});

describe("generateTemporaryPassword", () => {
  test("is 16 characters, easy to read out, and meets the minimum length", () => {
    const password = generateTemporaryPassword();
    expect(password).toHaveLength(16);
    expect(password).toMatch(/^[A-HJ-NP-Za-km-np-z2-9]{16}$/);
  });

  test("never uses look-alike characters", () => {
    const many = Array.from({ length: 200 }, generateTemporaryPassword).join("");
    expect(many).not.toMatch(/[lI1O0o]/);
  });

  test("is different every time", () => {
    const passwords = new Set(Array.from({ length: 100 }, generateTemporaryPassword));
    expect(passwords.size).toBe(100);
  });
});

describe("tokens", () => {
  test("newToken is long and unique", () => {
    const a = newToken();
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).not.toBe(newToken());
  });

  test("sha256 is deterministic", () => {
    expect(sha256("abc")).toBe(sha256("abc"));
    expect(sha256("abc")).not.toBe(sha256("abd"));
  });
});
