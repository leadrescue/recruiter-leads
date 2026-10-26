import { describe, expect, test } from "vitest";
import { PDFArray, PDFDocument, PDFRawStream, PDFRef, StandardFonts, decodePDFRawStream } from "pdf-lib";
import { FIELDS, SECTIONS } from "@/lib/form-schema";
import type { FieldDef } from "@/lib/form-types";
import { renderLeadPdf, renderLeadsPdf, wrap } from "@/lib/pdf";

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

const PAGE_WIDTH = 612;
const MARGIN = 54;
const BODY_SIZE = 10;
const LINE_HEIGHT = 14;
const LABEL_WIDTH = 150;
const ANSWER_WIDTH = 50;
const LONG_LABEL = 46;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

type TextItem = { readonly page: number; readonly x: number; readonly y: number; readonly text: string };

function decodeHex(hex: string): string {
  let out = "";
  for (let i = 0; i < hex.length; i += 2) out += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2), 16));
  return out;
}

function streamText(doc: PDFDocument, value: unknown): string {
  const object = value instanceof PDFRef ? doc.context.lookup(value) : value;
  if (object instanceof PDFArray) {
    return object.asArray().map((item) => streamText(doc, item)).join("\n");
  }
  if (object instanceof PDFRawStream) return Buffer.from(decodePDFRawStream(object).decode()).toString("latin1");
  return "";
}

function textItems(doc: PDFDocument): TextItem[] {
  const items: TextItem[] = [];
  doc.getPages().forEach((page, pageIndex) => {
    const source = streamText(doc, page.node.Contents());
    let x = 0;
    let y = 0;
    const pattern =
      /(-?\d*\.?\d+) (-?\d*\.?\d+) (-?\d*\.?\d+) (-?\d*\.?\d+) (-?\d*\.?\d+) (-?\d*\.?\d+) Tm|<([0-9A-Fa-f]+)>\s*Tj/g;
    for (const match of source.matchAll(pattern)) {
      if (match[7]) {
        const text = decodeHex(match[7]);
        if (text && y > 40) items.push({ page: pageIndex, x, y, text });
      } else {
        x = Number(match[5]);
        y = Number(match[6]);
      }
    }
  });
  return items;
}

function labelLayout(
  field: FieldDef,
  fonts: { readonly regular: Awaited<ReturnType<PDFDocument["embedFont"]>>; readonly bold: Awaited<ReturnType<PDFDocument["embedFont"]>> },
) {
  if (field.type === "yesno" || field.type === "ack") return { font: fonts.regular, width: CONTENT_WIDTH - ANSWER_WIDTH };
  if (field.label.length > LONG_LABEL) return { font: fonts.bold, width: CONTENT_WIDTH };
  return { font: fonts.bold, width: LABEL_WIDTH - 10 };
}

describe("renderLeadPdf", () => {
  test("returns a PDF document", async () => {
    const bytes = await renderLeadPdf(lead, "Alice");
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1000);
    const doc = await PDFDocument.load(bytes);
    const text = textItems(doc).map((item) => item.text).join("\n");
    expect(text).toContain("2026-10-25 8:00 AM ET");
    expect(text).not.toContain("UTC");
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

  test("keeps each question with its answer, and headings with the first item", async () => {
    const bytes = await renderLeadPdf(fullLead("Y"), "Alice");
    const doc = await PDFDocument.load(bytes);
    const items = textItems(doc);
    const measure = await PDFDocument.create();
    const fonts = {
      regular: await measure.embedFont(StandardFonts.Helvetica),
      bold: await measure.embedFont(StandardFonts.HelveticaBold),
    };
    const byFirstLine = new Map<string, string[]>();

    for (const field of FIELDS) {
      const layout = labelLayout(field, fonts);
      const lines = wrap(field.label, layout.font, BODY_SIZE, layout.width).filter((line) => line.length > 0);
      if (lines.length < 2) continue;
      const previous = byFirstLine.get(lines[0]);
      if (previous && previous.join("\n") !== lines.join("\n")) byFirstLine.set(lines[0], []);
      else if (!previous) byFirstLine.set(lines[0], lines);
    }

    const wrapped = [...byFirstLine.values()].filter((lines) => lines.length > 1);
    expect(wrapped.some((lines) => lines.join(" ").includes("violation of security policy"))).toBe(true);
    expect(wrapped.some((lines) => lines.join(" ").includes("Place of birth: state or country"))).toBe(true);

    for (const lines of byFirstLine.values()) {
      if (lines.length < 2) continue;
      const heads = items.filter((item) => item.text === lines[0]);
      expect(heads.length, lines[0]).toBeGreaterThan(0);
      for (const head of heads) {
        for (let index = 1; index < lines.length; index++) {
          const match = items.find(
            (item) => item.page === head.page && item.text === lines[index] && Math.abs(head.y - LINE_HEIGHT * index - item.y) < 2.5,
          );
          expect(match, `"${lines[index]}" left the page of "${lines[0]}"`).toBeTruthy();
        }
      }
    }

    const headings = new Set<string>(["Recruiter notes"]);
    for (const section of SECTIONS) {
      headings.add(section.title);
      for (const field of section.fields) if (field.group) headings.add(field.group);
    }
    const content = items.filter((item) => item.y > 48);
    for (const page of doc.getPages().keys()) {
      const onPage = content.filter((item) => item.page === page);
      const lowest = onPage.reduce((bottom, item) => Math.min(bottom, item.y), Number.POSITIVE_INFINITY);
      for (const item of onPage) {
        if (!headings.has(item.text)) continue;
        expect(item.y, `${item.text} was left at the bottom of page ${page + 1}`).toBeGreaterThan(lowest + 1);
      }
    }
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
