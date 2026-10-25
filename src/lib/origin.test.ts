import { describe, expect, test } from "vitest";
import { applyUrl, configuredOrigin } from "@/lib/origin";

describe("configuredOrigin", () => {
  test("is undefined when nothing is configured", () => {
    expect(configuredOrigin(undefined)).toBeUndefined();
    expect(configuredOrigin("")).toBeUndefined();
    expect(configuredOrigin("   ")).toBeUndefined();
  });

  test("accepts an http or https origin", () => {
    expect(configuredOrigin("https://apply.example.com")).toBe("https://apply.example.com");
    expect(configuredOrigin("http://203.0.113.5:3000")).toBe("http://203.0.113.5:3000");
  });

  test("keeps only the origin, dropping any path, query or trailing slash", () => {
    expect(configuredOrigin("https://apply.example.com/some/path/?x=1")).toBe("https://apply.example.com");
    expect(configuredOrigin(" https://apply.example.com/ ")).toBe("https://apply.example.com");
  });

  test("drops embedded credentials", () => {
    expect(configuredOrigin("https://user:secret@apply.example.com")).toBe("https://apply.example.com");
  });

  test("rejects other schemes and garbage", () => {
    expect(configuredOrigin("ftp://apply.example.com")).toBeUndefined();
    expect(configuredOrigin("javascript:alert(1)")).toBeUndefined();
    expect(configuredOrigin("not a url")).toBeUndefined();
    expect(configuredOrigin("apply.example.com")).toBeUndefined();
  });
});

describe("applyUrl", () => {
  test("builds an absolute link from a configured origin", () => {
    expect(applyUrl("https://apply.example.com", "jane-smith")).toBe("https://apply.example.com/apply/jane-smith");
  });

  test("falls back to a relative path when there is no origin", () => {
    expect(applyUrl(undefined, "jane-smith")).toBe("/apply/jane-smith");
  });

  test("encodes the slug", () => {
    expect(applyUrl("https://a.example", "a b")).toBe("https://a.example/apply/a%20b");
  });
});
