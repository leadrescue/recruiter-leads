import { describe, expect, test } from "vitest";
import { isSecureRequest } from "@/lib/cookie-security";

describe("isSecureRequest", () => {
  test("is true for an HTTPS request", () => {
    expect(isSecureRequest("https")).toBe(true);
  });

  test("is false for plain HTTP, so the cookie is kept", () => {
    expect(isSecureRequest("http")).toBe(false);
  });

  test("is false when no protocol is known", () => {
    expect(isSecureRequest(undefined)).toBe(false);
    expect(isSecureRequest(null)).toBe(false);
    expect(isSecureRequest("")).toBe(false);
  });

  test("uses only the first value of a list", () => {
    expect(isSecureRequest("https,http")).toBe(true);
    expect(isSecureRequest("https, http")).toBe(true);
    expect(isSecureRequest("http,https")).toBe(false);
  });

  test("ignores case and spaces", () => {
    expect(isSecureRequest(" HTTPS ")).toBe(true);
  });

  test("does not treat other values as secure", () => {
    expect(isSecureRequest("ws")).toBe(false);
    expect(isSecureRequest("httpsx")).toBe(false);
    expect(isSecureRequest("garbage")).toBe(false);
  });
});
