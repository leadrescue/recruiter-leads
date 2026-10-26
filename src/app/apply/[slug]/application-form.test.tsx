// @vitest-environment jsdom
import { cleanup, fireEvent, render, type RenderResult } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FIELDS, SECTIONS } from "@/lib/form-schema";
import type { FieldDef } from "@/lib/form-types";
import { ApplicationForm } from "./application-form";

const { submitApplication } = vi.hoisted(() => ({
  submitApplication: vi.fn(async () => ({})),
}));

vi.mock("./actions", () => ({
  submitApplication,
}));

afterEach(() => {
  cleanup();
  submitApplication.mockClear();
});

beforeEach(() => {
  window.scrollTo = () => {};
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
    expect(submitApplication).not.toHaveBeenCalled();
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
    expect(submitApplication).not.toHaveBeenCalled();

    const signature = view.container.querySelector('input[name="signatureName"]');
    if (!signature) throw new Error("missing signature");
    fireEvent.keyDown(signature, { key: "Enter" });
    expect(submitApplication).not.toHaveBeenCalled();
    expect(visibleHeading(view.container)).toBe("Personal information");
    expect(progressLabel(view.container)).toBe(`Step 2 of ${SECTIONS.length}`);

    const seen = walk(view);
    expect(seen).toContain("Spouse");
    expect(seen.at(-1)).toBe("Documents to bring");
    expect(progressLabel(view.container)).toBe(`Step ${SECTIONS.length} of ${SECTIONS.length}`);
    expect(view.container.querySelector(".progress")?.textContent).not.toContain("skipped");
    expect(submitApplication).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Submit application" }));
    });
    expect(submitApplication).toHaveBeenCalledTimes(1);
  }, 30_000);

  test("a path that skips the spouse section keeps the same total and says so", () => {
    const view = render(<ApplicationForm slug="ada" />);
    fill(view.container, { maritalStatus: "Never Married" });
    const seen = walk(view);
    expect(seen).not.toContain("Spouse");
    expect(seen.at(-1)).toBe("Documents to bring");
    expect(progressLabel(view.container)).toBe(`Step ${SECTIONS.length} of ${SECTIONS.length}`);
    expect(view.container.querySelector(".progress")?.textContent).toContain("1 earlier section was skipped");
    expect(submitApplication).not.toHaveBeenCalled();
  }, 30_000);
});
