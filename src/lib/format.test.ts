import { describe, expect, test } from "vitest";
import { formatTimestamp, statusLabel } from "@/lib/format";

describe("formatTimestamp", () => {
  test("shows US Eastern time with an ET label", () => {
    expect(formatTimestamp("2026-10-25T21:37:00.000Z")).toBe("2026-10-25 5:37 PM ET");
  });

  test("uses daylight time in October and standard time in January", () => {
    expect(formatTimestamp("2026-10-25T21:37:00.000Z")).toBe("2026-10-25 5:37 PM ET");
    expect(formatTimestamp("2026-01-15T21:37:00.000Z")).toBe("2026-01-15 4:37 PM ET");
  });

  test("follows the spring-forward and fall-back transitions", () => {
    expect(formatTimestamp("2026-03-08T06:30:00.000Z")).toBe("2026-03-08 1:30 AM ET");
    expect(formatTimestamp("2026-03-08T07:30:00.000Z")).toBe("2026-03-08 3:30 AM ET");
    expect(formatTimestamp("2026-11-01T04:30:00.000Z")).toBe("2026-11-01 12:30 AM ET");
    expect(formatTimestamp("2026-11-01T07:30:00.000Z")).toBe("2026-11-01 2:30 AM ET");
  });

  test("leaves an unreadable value unchanged", () => {
    expect(formatTimestamp("not-a-date")).toBe("not-a-date");
  });
});

describe("statusLabel", () => {
  test("capitalizes the status", () => {
    expect(statusLabel("new")).toBe("New");
  });
});
