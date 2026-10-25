import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { SECTIONS, displayValue } from "@/lib/form-schema";
import type { FieldDef } from "@/lib/form-types";
import { formatTimestamp } from "@/lib/format";
import type { LeadView } from "@/lib/types";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const BODY_SIZE = 10;
const LINE_HEIGHT = 14;
const LABEL_WIDTH = 150;
const ANSWER_WIDTH = 50;
const LONG_LABEL = 46;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const FOOTER_Y = 30;

const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.4, 0.4, 0.4);
const FLAG = rgb(0.7, 0.1, 0.1);

function printable(text: string): string {
  let out = "";
  for (const ch of text.replace(/\r\n?/g, "\n").replace(/\t/g, " ")) {
    const code = ch.codePointAt(0) ?? 0;
    const keep = ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff);
    out += keep ? ch : "?";
  }
  return out;
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of printable(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      let rest = word;
      while (font.widthOfTextAtSize(rest, size) > width) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > width) cut--;
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      const candidate = line ? `${line} ${rest}` : rest;
      if (line && font.widthOfTextAtSize(candidate, size) > width) {
        lines.push(line);
        line = rest;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function renderLeadPdf(lead: LeadView, recruiterName: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(`Application ${lead.id}`);
  doc.setProducer("recruiter-leads");

  let page: PDFPage = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN) {
      page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
  };

  const heading = (text: string, size: number) => {
    ensureSpace(size + 14 + LINE_HEIGHT * 2);
    y -= size;
    page.drawText(printable(text), { x: MARGIN, y, size, font: bold, color: INK });
    y -= 10;
  };

  const subheading = (text: string) => {
    ensureSpace(LINE_HEIGHT * 3);
    y -= LINE_HEIGHT + 4;
    page.drawText(printable(text), { x: MARGIN, y, size: BODY_SIZE, font: bold, color: MUTED });
    y -= 2;
  };

  const drawLines = (lines: readonly string[], x: number, lineFont: PDFFont, color = INK) => {
    for (const line of lines) {
      ensureSpace(LINE_HEIGHT);
      y -= LINE_HEIGHT;
      page.drawText(line, { x, y, size: BODY_SIZE, font: lineFont, color });
    }
  };

  const row = (label: string, value: string) => {
    const labelLines = wrap(label, bold, BODY_SIZE, LABEL_WIDTH - 10);
    const valueLines = wrap(value === "" ? "-" : value, font, BODY_SIZE, CONTENT_WIDTH - LABEL_WIDTH);
    const count = Math.max(labelLines.length, valueLines.length);
    for (let i = 0; i < count; i++) {
      ensureSpace(LINE_HEIGHT);
      y -= LINE_HEIGHT;
      if (labelLines[i]) page.drawText(labelLines[i], { x: MARGIN, y, size: BODY_SIZE, font: bold, color: INK });
      if (valueLines[i]) page.drawText(valueLines[i], { x: MARGIN + LABEL_WIDTH, y, size: BODY_SIZE, font, color: INK });
    }
    y -= 3;
  };

  // Yes/No and agreement answers: the answer first, then the full question beside it.
  const statement = (answer: string, label: string) => {
    const lines = wrap(label, font, BODY_SIZE, CONTENT_WIDTH - ANSWER_WIDTH);
    lines.forEach((line, i) => {
      ensureSpace(LINE_HEIGHT);
      y -= LINE_HEIGHT;
      if (i === 0) {
        page.drawText(answer.toUpperCase(), { x: MARGIN, y, size: BODY_SIZE, font: bold, color: answer === "Yes" ? FLAG : INK });
      }
      page.drawText(line, { x: MARGIN + ANSWER_WIDTH, y, size: BODY_SIZE, font, color: INK });
    });
    y -= 3;
  };

  // Free-text answers whose question is too long for the label column.
  const longRow = (label: string, value: string) => {
    drawLines(wrap(label, bold, BODY_SIZE, CONTENT_WIDTH), MARGIN, bold);
    drawLines(wrap(value, font, BODY_SIZE, CONTENT_WIDTH - 14), MARGIN + 14, font);
    y -= 3;
  };

  const entry = (field: FieldDef, value: string) => {
    const shown = displayValue(field, value);
    if (field.type === "yesno" || field.type === "ack") statement(shown, field.label);
    else if (field.label.length > LONG_LABEL) longRow(field.label, shown);
    else row(field.label, shown);
  };

  heading("Enlistment application", 20);
  row("Reference", lead.id);
  row("Recruiter", recruiterName);
  row("Submitted", formatTimestamp(lead.createdAt));
  row("Status", lead.status);
  drawLines(["Questions the applicant did not answer or that did not apply are left out."], MARGIN, font, MUTED);

  for (const section of SECTIONS) {
    const answered = section.fields.filter((field) => (lead.answers[field.key] ?? "") !== "");
    if (answered.length === 0) continue;
    y -= 10;
    heading(section.title, 13);
    let lastGroup: string | undefined;
    for (const field of answered) {
      if (field.group && field.group !== lastGroup) subheading(field.group);
      lastGroup = field.group;
      entry(field, lead.answers[field.key]);
    }
  }

  if (lead.notes.trim() !== "") {
    y -= 10;
    heading("Recruiter notes", 13);
    drawLines(wrap(lead.notes, font, BODY_SIZE, CONTENT_WIDTH), MARGIN, font);
  }

  const pages = doc.getPages();
  pages.forEach((p, index) => {
    p.drawText(`Confidential - contains personal information. Page ${index + 1} of ${pages.length}`, {
      x: MARGIN,
      y: FOOTER_Y,
      size: 8,
      font,
      color: MUTED,
    });
  });

  return doc.save();
}

export async function renderLeadsPdf(
  leads: readonly LeadView[],
  recruiterName: string,
): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  merged.setTitle(`Applications for ${printable(recruiterName)}`);
  merged.setProducer("recruiter-leads");
  if (leads.length === 0) {
    const font = await merged.embedFont(StandardFonts.Helvetica);
    const page = merged.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    page.drawText("No applications yet.", { x: MARGIN, y: PAGE_HEIGHT - MARGIN - 20, size: 14, font });
    return merged.save();
  }
  for (const lead of leads) {
    const source = await PDFDocument.load(await renderLeadPdf(lead, recruiterName));
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }
  return merged.save();
}
