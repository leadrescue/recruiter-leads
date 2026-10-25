import { describe, expect, test } from "vitest";
import { createRateLimiter } from "@/lib/rate-limit";

function clock(start = 1_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => void (t += ms) };
}

describe("createRateLimiter", () => {
  test("allows up to max attempts then blocks", () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 3, windowMs: 1000, now: c.now });
    expect([1, 2, 3, 4].map(() => limiter.check("a"))).toEqual([true, true, true, false]);
  });

  test("allows again once the window has passed", () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
    expect(limiter.check("a")).toBe(true);
    expect(limiter.check("a")).toBe(false);
    c.advance(1001);
    expect(limiter.check("a")).toBe(true);
  });

  test("tracks each key separately", () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
    expect(limiter.check("a")).toBe(true);
    expect(limiter.check("b")).toBe(true);
  });

  test("blocked attempts do not extend the lockout", () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
    limiter.check("a");
    c.advance(900);
    expect(limiter.check("a")).toBe(false);
    c.advance(200);
    expect(limiter.check("a")).toBe(true);
  });

  test("reset clears a key", () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
    limiter.check("a");
    limiter.reset("a");
    expect(limiter.check("a")).toBe(true);
  });

  test("drops expired keys so memory does not grow forever", () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
    for (let i = 0; i < 50; i++) limiter.check(`k${i}`);
    c.advance(5000);
    limiter.check("fresh");
    expect(limiter.size()).toBe(1);
  });
});
