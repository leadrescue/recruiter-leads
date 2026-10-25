import { describe, expect, test } from "vitest";
import { PDFDocument } from "pdf-lib";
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
