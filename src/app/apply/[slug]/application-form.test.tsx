// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, type RenderResult } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FIELDS, SECTIONS } from "@/lib/form-schema";
import type { FieldDef } from "@/lib/form-types";

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }));
vi.mock("@/lib/navigate", () => ({ navigateTo }));

import { ApplicationForm } from "./application-form";

const fetchMock = vi.fn();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const STORED = { kind: "stored", redirectTo: "/apply/ada/thanks?ref=abc123" };

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => json(200, STORED));
  navigateTo.mockReset();
  window.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// The form renders every question, so walking all of the steps re-renders that tree once per step.

function sampleValue(field: FieldDef): string {
  switch (field.type) {
    case "date":
      return "1999-03-14";
    case "email":
      return "test@example.com";
    case "tel":
      return "305-555-0100";
    case "number":
      return "1";
    case "select":
    case "radio":
      return field.options?.[0] ?? "";
    case "yesno":
      return "N";
    case "ack":
      return "Y";
    case "multi":
      return (field.options ?? []).slice(0, 2).join(",");
    default:
      return "Test";
  }
}

function fill(container: HTMLElement, overrides: Record<string, string> = {}) {
  for (const field of FIELDS) {
    const value = overrides[field.key] ?? sampleValue(field);
    if (field.type === "yesno" || field.type === "radio" || field.type === "ack" || field.type === "multi") {
      const chosen = new Set(value.split(","));
      for (const input of container.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(field.key)}"]`)) {
        input.checked = chosen.has(input.value);
      }
      continue;
    }
    const control = container.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      `[name="${CSS.escape(field.key)}"]`,
    );
    if (control) control.value = value;
  }
  // Setting a control's value also updates React's value tracker, which then ignores the change
  // event. Point the tracker at the previous value so the form's onChange runs once for every field.
  const text = container.querySelector<HTMLInputElement>('input[name="signatureName"]');
  if (!text) throw new Error("form controls missing");
  const tracker = (text as HTMLInputElement & { _valueTracker?: { setValue: (value: string) => void } })._valueTracker;
  tracker?.setValue("");
  fireEvent.change(text);
}

function visibleHeading(container: HTMLElement): string {
  const heading = container.querySelector("section:not([hidden]) h2");
  if (!heading?.textContent) throw new Error("no visible section");
  return heading.textContent;
}

function progressLabel(container: HTMLElement): string {
  return container.querySelector(".progress strong")?.textContent ?? "";
}

function walk(view: RenderResult): string[] {
  const seen: string[] = [];
  for (let guard = 0; guard < SECTIONS.length + 2; guard++) {
    const title = visibleHeading(view.container);
    seen.push(title);
    const next = view.queryByRole("button", { name: "Next" });
    if (!next) break;
    fireEvent.click(next);
    expect(fetchMock).not.toHaveBeenCalled();
    const submit = view.queryByRole("button", { name: "Submit application" });
    if (submit) {
      expect(submit).not.toBe(next);
      expect(visibleHeading(view.container)).toBe("Documents to bring");
    } else if (visibleHeading(view.container) === title) {
      const errors = [...view.container.querySelectorAll(".error")].map((node) => node.textContent).join("; ");
      throw new Error(`stuck on ${title}: ${errors}`);
    }
  }
  return seen;
}

function atLastStep(overrides: Record<string, string> = {}): RenderResult {
  const view = render(<ApplicationForm slug="ada" />);
  fill(view.container, { maritalStatus: "Never Married", ...overrides });
  walk(view);
  return view;
}

async function submit(view: RenderResult) {
  await act(async () => {
    fireEvent.click(view.getByRole("button", { name: "Submit application" }));
  });
}

describe("ApplicationForm steps", () => {
  test("the step total stays fixed when the spouse section appears", () => {
    const view = render(<ApplicationForm slug="ada" />);
    expect(progressLabel(view.container)).toBe(`Step 1 of ${SECTIONS.length}`);
    const progress = view.getByRole("progressbar");
    expect(progress.getAttribute("max")).toBe(String(SECTIONS.length));
    expect(SECTIONS.length).toBeGreaterThan(16);

    fill(view.container, { maritalStatus: "Married" });
    expect(progressLabel(view.container)).toBe(`Step 1 of ${SECTIONS.length}`);
    expect(progress.getAttribute("max")).toBe(String(SECTIONS.length));
    expect(view.container.querySelector(".progress")?.textContent).not.toContain("of 16");
  });

  test("Next never submits, and only the last step's button does", async () => {
    const view = render(<ApplicationForm slug="ada" />);
    fill(view.container, { maritalStatus: "Married" });

    const form = view.container.querySelector("form");
    if (!form) throw new Error("missing form");
    fireEvent.submit(form);
    expect(fetchMock).not.toHaveBeenCalled();

    const signature = view.container.querySelector('input[name="signatureName"]');
    if (!signature) throw new Error("missing signature");
    fireEvent.keyDown(signature, { key: "Enter" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(visibleHeading(view.container)).toBe("Personal information");
    expect(progressLabel(view.container)).toBe(`Step 2 of ${SECTIONS.length}`);

    const seen = walk(view);
    expect(seen).toContain("Spouse");
    expect(seen.at(-1)).toBe("Documents to bring");
    expect(progressLabel(view.container)).toBe(`Step ${SECTIONS.length} of ${SECTIONS.length}`);
    expect(view.container.querySelector(".progress")?.textContent).not.toContain("skipped");
    expect(fetchMock).not.toHaveBeenCalled();

    await submit(view);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  }, 30_000);

  test("a path that skips the spouse section keeps the same total and says so", () => {
    const view = render(<ApplicationForm slug="ada" />);
    fill(view.container, { maritalStatus: "Never Married" });
    const seen = walk(view);
    expect(seen).not.toContain("Spouse");
    expect(seen.at(-1)).toBe("Documents to bring");
    expect(progressLabel(view.container)).toBe(`Step ${SECTIONS.length} of ${SECTIONS.length}`);
    expect(view.container.querySelector(".progress")?.textContent).toContain("1 earlier section was skipped");
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30_000);
});

describe("ApplicationForm sending", () => {
  test("sends every answer, including the documents ticked, to a stable address that does not change between deployments", async () => {
    const view = atLastStep();
    await submit(view);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/apply/ada");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    const { values } = JSON.parse(String(init.body)) as { values: Record<string, string> };
    expect(values.signatureName).toBe("Test");
    expect(values.documents.split(",").length).toBeGreaterThanOrEqual(2);
    expect(values.documents).toContain("Driver's license");
  }, 30_000);

  test("a stored application goes to the thank-you page", async () => {
    const view = atLastStep();
    await submit(view);
    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith("/apply/ada/thanks?ref=abc123"));
  }, 30_000);

  test("will not follow a reply that points to another site", async () => {
    fetchMock.mockImplementation(async () => json(200, { kind: "stored", redirectTo: "https://evil.example/steal" }));
    const view = atLastStep();
    await submit(view);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/something went wrong/i));
    expect(navigateTo).not.toHaveBeenCalled();
  }, 30_000);

  test("cannot be sent twice while it is sending", async () => {
    let finish: (response: Response) => void = () => {};
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => (finish = resolve)));
    const view = atLastStep();
    await submit(view);
    const sending = view.getByRole("button", { name: "Sending..." }) as HTMLButtonElement;
    expect(sending.disabled).toBe(true);
    fireEvent.click(sending);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => finish(json(200, STORED)));
    await waitFor(() => expect(navigateTo).toHaveBeenCalledTimes(1));
  }, 30_000);
});

describe("ApplicationForm when sending fails", () => {
  test("a network failure keeps the person's answers and place, and says what happened", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const view = atLastStep();
    await submit(view);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/could not reach the server/i);
    expect(alert.textContent).toMatch(/answers are still on this page/i);
    expect(visibleHeading(view.container)).toBe("Documents to bring");
    expect((view.container.querySelector('input[name="signatureName"]') as HTMLInputElement).value).toBe("Test");
    const again = view.getByRole("button", { name: "Submit application" }) as HTMLButtonElement;
    expect(again.disabled).toBe(false);
    expect(navigateTo).not.toHaveBeenCalled();
  }, 30_000);

  test("the person can simply try again after a failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const view = atLastStep();
    await submit(view);
    await screen.findByRole("alert");
    await submit(view);
    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith("/apply/ada/thanks?ref=abc123"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  }, 30_000);

  test("an error page from a proxy instead of our reply does not crash the form", async () => {
    fetchMock.mockImplementation(async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    const view = atLastStep();
    await submit(view);
    expect((await screen.findByRole("alert")).textContent).toMatch(/something went wrong/i);
    expect(visibleHeading(view.container)).toBe("Documents to bring");
  }, 30_000);

  test("messages from the server are shown, for example the rate limit", async () => {
    fetchMock.mockImplementation(async () =>
      json(429, { kind: "rate-limited", message: "Too many submissions from your network. Please try again later." }),
    );
    const view = atLastStep();
    await submit(view);
    expect((await screen.findByRole("alert")).textContent).toContain("Too many submissions from your network.");
    expect(navigateTo).not.toHaveBeenCalled();
  }, 30_000);

  test("answers the server rejects send the person to the step that needs attention", async () => {
    fetchMock.mockImplementation(async () => json(422, { kind: "invalid", errors: { lastName: "Required" } }));
    const view = atLastStep();
    await submit(view);
    await waitFor(() => expect(visibleHeading(view.container)).toBe("Personal information"));
    expect(view.container.textContent).toContain("1 answer needs attention");
    expect((view.container.querySelector('input[name="signatureName"]') as HTMLInputElement).value).toBe("Test");
    expect(navigateTo).not.toHaveBeenCalled();
  }, 30_000);
});
