import { describe, expect, test } from "vitest";
import { readLimitedText } from "@/lib/read-body";

function post(body: BodyInit | null): Request {
  return new Request("http://localhost/submit", {
    method: "POST",
    body,
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit);
}

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe("readLimitedText", () => {
  test("returns the body when it is within the limit", async () => {
    expect(await readLimitedText(post('{"a":1}'), 100)).toBe('{"a":1}');
  });

  test("returns an empty string when there is no body", async () => {
    expect(await readLimitedText(post(null), 100)).toBe("");
  });

  test("refuses a body that is over the limit", async () => {
    expect(await readLimitedText(post("x".repeat(200)), 100)).toBeUndefined();
  });

  test("allows a body of exactly the limit", async () => {
    expect(await readLimitedText(post("x".repeat(100)), 100)).toBe("x".repeat(100));
  });

  test("refuses a streamed body that grows past the limit, even with no declared length", async () => {
    const request = post(streamOf("12345", "12345", "12345"));
    expect(request.headers.get("content-length")).toBeNull();
    expect(await readLimitedText(request, 10)).toBeUndefined();
  });

  test("counts bytes, not characters", async () => {
    // Six two-byte characters are 12 bytes.
    expect(await readLimitedText(post("éééééé"), 10)).toBeUndefined();
    expect(await readLimitedText(post("éééééé"), 12)).toBe("éééééé");
  });

  test("reads text that arrives in several pieces, including a character split across pieces", async () => {
    const bytes = new TextEncoder().encode("a€b");
    const first = bytes.slice(0, 2);
    const second = bytes.slice(2);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(first);
        controller.enqueue(second);
        controller.close();
      },
    });
    expect(await readLimitedText(post(stream), 100)).toBe("a€b");
  });
});
