import { describe, expect, test } from "vitest";
import { PDFDocument } from "pdf-lib";
import { FIELDS } from "@/lib/form-schema";
import { renderLeadPdf, renderLeadsPdf } from "@/lib/pdf";

const lead = {
  id: "lead-1",
  createdAt: "2026-10-25T12:00:00.000Z",
  status: "new" as const,
  notes: "",
  answers: {
    lastName: "Alequin",
    firstName: "George",
    dateOfBirth: "1999-03-14",
    stateOfBirth: "FL",
    email: "george@example.com",
  },
};

describe("renderLeadPdf", () => {
  test("returns a PDF document", async () => {
    const bytes = await renderLeadPdf(lead, "Alice");
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1000);
  });

  test("does not throw on characters outside the PDF standard font", async () => {
    const odd = { ...lead, answers: { ...lead.answers, firstName: "Łukasz 山田 😀" } };
    await expect(renderLeadPdf(odd, "Alice")).resolves.toBeInstanceOf(Uint8Array);
  });

  test("handles very long values across pages", async () => {
    const long = { ...lead, notes: "word ".repeat(5000) };
    await expect(renderLeadPdf(long, "Alice")).resolves.toBeInstanceOf(Uint8Array);
  });
});

function fullLead(yesAnswer = "N") {
  const answers: Record<string, string> = {};
  for (const field of FIELDS) {
    if (field.type === "yesno") answers[field.key] = yesAnswer;
    else if (field.type === "ack") answers[field.key] = "Y";
    else if (field.type === "date") answers[field.key] = "1999-03-14";
    else if (field.type === "select" || field.type === "radio") answers[field.key] = field.options?.[0] ?? "";
    else if (field.type === "multi") answers[field.key] = (field.options ?? []).slice(0, 2).join(",");
    else if (field.type === "number") answers[field.key] = "2";
    else if (field.type === "email") answers[field.key] = "full@example.com";
    else if (field.type === "tel") answers[field.key] = "305-555-0100";
    else answers[field.key] = "Sample answer text";
  }
  return { ...lead, answers };
}

describe("renderLeadPdf with the full questionnaire", () => {
  test("renders every answered question across many pages", async () => {
    const bytes = await renderLeadPdf(fullLead("Y"), "Alice");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(15);
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
  });

  test("leaves unanswered questions out so a short application stays short", async () => {
    const short = await PDFDocument.load(await renderLeadPdf(lead, "Alice"));
    const full = await PDFDocument.load(await renderLeadPdf(fullLead(), "Alice"));
    expect(short.getPageCount()).toBe(1);
    expect(full.getPageCount()).toBeGreaterThan(short.getPageCount());
  });
});

describe("renderLeadsPdf", () => {
  test("merges every lead into one document", async () => {
    const leads = [lead, { ...lead, id: "lead-2" }, { ...lead, id: "lead-3" }];
    const bytes = await renderLeadsPdf(leads, "Alice");
    const merged = await PDFDocument.load(bytes);
    const single = await PDFDocument.load(await renderLeadPdf(lead, "Alice"));
    expect(merged.getPageCount()).toBe(single.getPageCount() * 3);
  });

  test("still returns a valid PDF when there are no leads", async () => {
    const bytes = await renderLeadsPdf([], "Alice");
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
