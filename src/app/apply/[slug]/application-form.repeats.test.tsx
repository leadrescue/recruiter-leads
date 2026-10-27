// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, type RenderResult } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FIELDS } from "@/lib/form-schema";
import { REPEAT_SETS } from "@/lib/form-content/repeats";
import type { FieldDef } from "@/lib/form-types";

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }));
vi.mock("@/lib/navigate", () => ({ navigateTo }));

import { ApplicationForm } from "./application-form";

const fetchMock = vi.fn();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => json(200, { kind: "stored", redirectTo: "/apply/ada/thanks?ref=abc" }));
  navigateTo.mockReset();
  window.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

const BY_KEY = new Map(FIELDS.map((field) => [field.key, field]));

// Fills every empty question on the step that is showing. Questions inside entries that are not shown do not exist, so
// they are not filled either.
function fill(container: HTMLElement, overrides: Record<string, string> = {}) {
  const step = container.querySelector("section:not([hidden])");
  const names = new Set([...(step?.querySelectorAll("[name]") ?? [])].map((element) => element.getAttribute("name") ?? ""));
  for (const name of names) {
    const field = BY_KEY.get(name);
    if (!field) continue;
    const value = overrides[name] ?? sampleValue(field);
    if (field.type === "yesno" || field.type === "radio" || field.type === "ack" || field.type === "multi") {
      const inputs = [...container.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(name)}"]`)];
      if (inputs.some((input) => input.checked)) continue;
      const chosen = new Set(value.split(","));
      for (const input of inputs) input.checked = chosen.has(input.value);
      continue;
    }
    const control = container.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${CSS.escape(name)}"]`);
    if (control && control.value === "") control.value = value;
  }
  announce(container);
}

// Setting a control's value also updates React's value tracker, which then ignores the change event. Point the tracker
// at the previous value so the form's onChange runs.
function announce(container: HTMLElement) {
  const text = container.querySelector<HTMLInputElement>('input[name="signatureName"]');
  if (!text) throw new Error("form controls missing");
  const tracker = (text as HTMLInputElement & { _valueTracker?: { setValue: (value: string) => void } })._valueTracker;
  tracker?.setValue("");
  fireEvent.change(text);
}

function type(container: HTMLElement, name: string, value: string) {
  const control = container.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!control) throw new Error(`no field ${name}`);
  fireEvent.change(control, { target: { value } });
}

const field = (container: HTMLElement, name: string) => container.querySelector<HTMLInputElement>(`[name="${name}"]`);
const heading = (container: HTMLElement) => container.querySelector("section:not([hidden]) h2")?.textContent;

function goTo(view: RenderResult, title: string, overrides: Record<string, string> = {}) {
  for (let guard = 0; guard < 20 && heading(view.container) !== title; guard++) {
    fill(view.container, overrides);
    fireEvent.click(view.getByRole("button", { name: "Next" }));
  }
  expect(heading(view.container)).toBe(title);
}

function showResidences() {
  const view = render(<ApplicationForm slug="ada" />);
  goTo(view, "Residences");
  // The first residence has required questions, so answer them as a person would before moving on.
  fill(view.container);
  return view;
}

const add = (noun: string) => screen.queryByRole("button", { name: `+ Add another ${noun}` });
const remove = (label: string) => screen.queryByRole("button", { name: `Remove ${label}` });
const entry = (label: string) => screen.queryByRole("heading", { name: label });

describe("repeated groups in the form", { timeout: 60_000 }, () => {
  test("only the first entry shows, with a button to add the next", () => {
    showResidences();
    expect(entry("Residence 1")).toBeTruthy();
    for (const n of [2, 3, 4]) expect(entry(`Residence ${n}`)).toBeNull();
    expect(add("residence")).toBeTruthy();
  });

  test("the first entry cannot be removed", () => {
    showResidences();
    expect(remove("Residence 1")).toBeNull();
  });

  test("Add reveals the next entry, which can be removed, and the button goes away at the maximum", () => {
    showResidences();
    for (const n of [2, 3, 4]) {
      expect(entry(`Residence ${n}`)).toBeNull();
      fireEvent.click(add("residence")!);
      expect(entry(`Residence ${n}`)).toBeTruthy();
      expect(remove(`Residence ${n}`)).toBeTruthy();
    }
    expect(add("residence")).toBeNull();
  });

  test("never shows more entries than the group has room for", () => {
    showResidences();
    for (let i = 0; i < 10; i++) if (add("residence")) fireEvent.click(add("residence")!);
    expect(screen.getAllByRole("heading", { name: /^Residence \d$/ })).toHaveLength(REPEAT_SETS.residence.max);
  });

  test("Remove clears what was typed and hides the entry, and adding it again starts blank", () => {
    const view = showResidences();
    fireEvent.click(add("residence")!);
    type(view.container, "res2_street", "12 Palm Way");
    type(view.container, "res2_city", "Miami");

    fireEvent.click(remove("Residence 2")!);
    expect(entry("Residence 2")).toBeNull();
    expect(field(view.container, "res2_street")).toBeNull();
    expect(add("residence")).toBeTruthy();

    fireEvent.click(add("residence")!);
    expect(field(view.container, "res2_street")?.value).toBe("");
    expect(field(view.container, "res2_city")?.value).toBe("");
  });

  test("removing a middle entry leaves the others alone, and Add fills the gap first", () => {
    const view = showResidences();
    fireEvent.click(add("residence")!);
    fireEvent.click(add("residence")!);
    type(view.container, "res2_street", "Two Street");
    type(view.container, "res3_street", "Three Street");

    fireEvent.click(remove("Residence 2")!);
    expect(entry("Residence 2")).toBeNull();
    expect(field(view.container, "res3_street")?.value).toBe("Three Street");

    fireEvent.click(add("residence")!);
    expect(entry("Residence 2")).toBeTruthy();
  });

  test("an empty extra entry does not stop Next", () => {
    const view = showResidences();
    fireEvent.click(add("residence")!);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(heading(view.container)).toBe("Employment");
  });

  test("entries that were added keep their answers when the person goes Back and Next", () => {
    const view = showResidences();
    fireEvent.click(add("residence")!);
    type(view.container, "res2_street", "12 Palm Way");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(heading(view.container)).toBe("Residences");
    expect(entry("Residence 2")).toBeTruthy();
    expect(field(view.container, "res2_street")?.value).toBe("12 Palm Way");
  });

  test("only shown entries are sent when the application is submitted", async () => {
    const view = showResidences();
    fireEvent.click(add("residence")!);
    type(view.container, "res2_street", "12 Palm Way");
    fireEvent.click(add("residence")!);
    fireEvent.click(add("residence")!);
    type(view.container, "res4_street", "Gone Street");
    fireEvent.click(remove("Residence 4")!);

    goTo(view, "Documents to bring");
    fill(view.container);
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body).values as Record<string, string>;
    expect(sent.res1_street).toBe("Test");
    expect(sent.res2_street).toBe("12 Palm Way");
    expect(Object.keys(sent).filter((key) => key.startsWith("res4_"))).toEqual([]);
    // Entries nobody opened are not in the submission at all, not even as empty answers.
    for (const prefix of ["job2_", "job3_", "job4_", "relative2_", "visit2_", "school2_", "alias2_", "prevName2_"]) {
      expect(Object.keys(sent).filter((key) => key.startsWith(prefix)), prefix).toEqual([]);
    }
  });

  test("the buttons are real buttons that do not submit the form, and focus follows the action", () => {
    const view = showResidences();
    const addButton = add("residence")!;
    expect(addButton.tagName).toBe("BUTTON");
    expect(addButton.getAttribute("type")).toBe("button");

    fireEvent.click(addButton);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field(view.container, "res2_from"));

    const removeButton = remove("Residence 2")!;
    expect(removeButton.getAttribute("type")).toBe("button");
    fireEvent.click(removeButton);
    expect(document.activeElement).toBe(add("residence"));
  });

  test("removing the last possible entry brings the Add button back and moves focus to it", () => {
    const view = showResidences();
    for (let i = 0; i < 3; i++) fireEvent.click(add("residence")!);
    expect(add("residence")).toBeNull();
    fireEvent.click(remove("Residence 4")!);
    expect(document.activeElement).toBe(add("residence"));
    expect(field(view.container, "res4_from")).toBeNull();
  });

  test("an entry the server reports a problem with is shown even if it was not open", async () => {
    const view = render(<ApplicationForm slug="ada" />);
    goTo(view, "Documents to bring");
    fetchMock.mockImplementationOnce(async () => json(422, { kind: "invalid", errors: { res3_zip: "Required" } }));
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
    await waitFor(() => expect(heading(view.container)).toBe("Residences"));
    expect(entry("Residence 3")).toBeTruthy();
    expect(view.container.querySelector("#res3_zip-error")?.textContent).toBe("Required");
  });

  test("a group whose entries are all required shows them all, with nothing to add or remove", () => {
    const view = render(<ApplicationForm slug="ada" />);
    goTo(view, "Citizenship and references");
    for (const n of [1, 2, 3]) {
      expect(entry(`Reference ${n}`)).toBeTruthy();
      expect(remove(`Reference ${n}`)).toBeNull();
    }
    expect(add("reference")).toBeNull();
  });

  test("every repeated group offers its own add button with its own wording", () => {
    const view = render(<ApplicationForm slug="ada" />);
    const overrides = { svcServed: "Y", moral001: "Y" };
    const seen = new Set<string>();
    for (let guard = 0; guard < 20; guard++) {
      fill(view.container, overrides);
      for (const button of screen.queryAllByRole("button", { name: /^\+ Add another / })) seen.add(button.textContent ?? "");
      const next = screen.queryByRole("button", { name: "Next" });
      if (!next) break;
      fireEvent.click(next);
    }
    expect([...seen].sort()).toEqual(
      [
        "+ Add another residence",
        "+ Add another job",
        "+ Add another period of service",
        "+ Add another foreign country visit",
        "+ Add another school",
        "+ Add another relative",
        "+ Add another previous name",
        "+ Add another charge",
        "+ Add another name",
      ].sort(),
    );
  });
});
