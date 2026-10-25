import { describe, expect, test } from "vitest";
import { parseTrustedHops, resolveClientAddress } from "@/lib/client-address";

describe("parseTrustedHops", () => {
  test("defaults to no trusted proxy", () => {
    expect(parseTrustedHops(undefined)).toBe(0);
    expect(parseTrustedHops("")).toBe(0);
    expect(parseTrustedHops("0")).toBe(0);
  });

  test("reads a small whole number", () => {
    expect(parseTrustedHops("1")).toBe(1);
    expect(parseTrustedHops(" 2 ")).toBe(2);
  });

  test("treats anything else as no trusted proxy", () => {
    expect(parseTrustedHops("abc")).toBe(0);
    expect(parseTrustedHops("-1")).toBe(0);
    expect(parseTrustedHops("1.5")).toBe(0);
    expect(parseTrustedHops("100")).toBe(0);
  });
});

describe("resolveClientAddress with no trusted proxy", () => {
  test("uses the connecting address and ignores forwarded headers", () => {
    expect(resolveClientAddress({ peer: "203.0.113.9", forwardedFor: "1.2.3.4", trustedHops: 0 })).toBe("203.0.113.9");
  });

  test("a client cannot get a fresh bucket by changing X-Forwarded-For", () => {
    const keys = new Set(
      ["1.1.1.1", "2.2.2.2", "3.3.3.3", "garbage"].map((forwardedFor) =>
        resolveClientAddress({ peer: "203.0.113.9", forwardedFor, trustedHops: 0 }),
      ),
    );
    expect(keys.size).toBe(1);
  });

  test("falls back to one shared key when the connecting address is unknown", () => {
    expect(resolveClientAddress({ peer: undefined, forwardedFor: "1.2.3.4", trustedHops: 0 })).toBe("unknown");
  });

  test("unwraps IPv4-mapped IPv6 addresses", () => {
    expect(resolveClientAddress({ peer: "::ffff:203.0.113.9", forwardedFor: undefined, trustedHops: 0 })).toBe("203.0.113.9");
  });

  test("keeps real IPv6 addresses", () => {
    expect(resolveClientAddress({ peer: "2001:db8::1", forwardedFor: undefined, trustedHops: 0 })).toBe("2001:db8::1");
  });

  test("does not accept junk as an address", () => {
    expect(resolveClientAddress({ peer: "<script>", forwardedFor: undefined, trustedHops: 0 })).toBe("unknown");
    expect(resolveClientAddress({ peer: "1".repeat(80), forwardedFor: undefined, trustedHops: 0 })).toBe("unknown");
  });
});

describe("resolveClientAddress behind trusted proxies", () => {
  test("trusts only the hop the proxy appended", () => {
    const address = resolveClientAddress({ peer: "10.0.0.2", forwardedFor: "1.2.3.4, 198.51.100.7", trustedHops: 1 });
    expect(address).toBe("198.51.100.7");
  });

  test("works when the proxy overwrites the header with a single value", () => {
    expect(resolveClientAddress({ peer: "10.0.0.2", forwardedFor: "198.51.100.7", trustedHops: 1 })).toBe("198.51.100.7");
  });

  test("counts hops from the right for a chain of proxies", () => {
    const forwardedFor = "spoofed, 198.51.100.7, 10.0.0.2";
    expect(resolveClientAddress({ peer: "10.0.0.3", forwardedFor, trustedHops: 2 })).toBe("198.51.100.7");
  });

  test("falls back to the connecting address when the header is shorter than expected", () => {
    expect(resolveClientAddress({ peer: "10.0.0.2", forwardedFor: "198.51.100.7", trustedHops: 2 })).toBe("10.0.0.2");
    expect(resolveClientAddress({ peer: "10.0.0.2", forwardedFor: undefined, trustedHops: 1 })).toBe("10.0.0.2");
  });

  test("falls back when the trusted hop is not a valid address", () => {
    expect(resolveClientAddress({ peer: "10.0.0.2", forwardedFor: "1.2.3.4, <script>", trustedHops: 1 })).toBe("10.0.0.2");
    expect(resolveClientAddress({ peer: "10.0.0.2", forwardedFor: `1.2.3.4, ${"9".repeat(80)}`, trustedHops: 1 })).toBe("10.0.0.2");
  });

  test("spoofed leading entries never change the key", () => {
    const keys = new Set(
      ["a", "b", "c"].map((spoof) =>
        resolveClientAddress({ peer: "10.0.0.2", forwardedFor: `${spoof}, 198.51.100.7`, trustedHops: 1 }),
      ),
    );
    expect(keys).toEqual(new Set(["198.51.100.7"]));
  });
});
