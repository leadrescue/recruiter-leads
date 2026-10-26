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

export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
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

type InkColor = ReturnType<typeof rgb>;
type Stroke = { readonly text: string; readonly x: number; readonly font: PDFFont; readonly color: InkColor; readonly size: number };
type Run = { readonly drop: number; readonly strokes: readonly Stroke[] };

export async function renderLeadPdf(lead: LeadView, recruiterName: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(`Application ${lead.id}`);
  doc.setProducer("recruiter-leads");

  let page: PDFPage = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  const pageRoom = PAGE_HEIGHT - MARGIN * 2;

  const newPage = () => {
    page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
  };

  // Draw a block on one page when it fits. A block taller than a page starts on a fresh page
  // and then breaks between lines, so a heading stays with the start of its first answer.
  const paint = (runs: readonly Run[]) => {
    const height = runs.reduce((sum, run) => sum + run.drop, 0);
    const atTop = y >= PAGE_HEIGHT - MARGIN - 0.5;
    if (height > y - MARGIN + 0.5 && !atTop) newPage();
    const split = height > pageRoom + 0.5;
    for (const run of runs) {
      const textual = run.strokes.length > 0 && run.drop >= LINE_HEIGHT;
      if (split && textual && y - run.drop < MARGIN) newPage();
      y -= run.drop;
      for (const stroke of run.strokes) {
        if (!stroke.text) continue;
        page.drawText(stroke.text, { x: stroke.x, y, size: stroke.size, font: stroke.font, color: stroke.color });
      }
    }
  };

  const gap = (drop: number): Run => ({ drop, strokes: [] });

  const line = (text: string, x: number, lineFont: PDFFont, color: InkColor, size = BODY_SIZE, drop = LINE_HEIGHT): Run => ({
    drop,
    strokes: text ? [{ text, x, font: lineFont, color, size }] : [],
  });

  const heading = (text: string, size: number, gapBefore = 0): Run[] => [
    ...(gapBefore ? [gap(gapBefore)] : []),
    line(printable(text), MARGIN, bold, INK, size, size),
    gap(10),
  ];

  const subheading = (text: string): Run[] => [
    line(printable(text), MARGIN, bold, MUTED, BODY_SIZE, LINE_HEIGHT + 4),
    gap(2),
  ];

  const textLines = (lines: readonly string[], x: number, lineFont: PDFFont, color: InkColor): Run[] =>
    lines.map((item) => line(item, x, lineFont, color));

  const row = (label: string, value: string): Run[] => {
    const labelLines = wrap(label, bold, BODY_SIZE, LABEL_WIDTH - 10);
    const valueLines = wrap(value === "" ? "-" : value, font, BODY_SIZE, CONTENT_WIDTH - LABEL_WIDTH);
    const count = Math.max(labelLines.length, valueLines.length);
    const runs: Run[] = [];
    for (let i = 0; i < count; i++) {
      const strokes: Stroke[] = [];
      if (labelLines[i]) strokes.push({ text: labelLines[i], x: MARGIN, font: bold, color: INK, size: BODY_SIZE });
      if (valueLines[i]) strokes.push({ text: valueLines[i], x: MARGIN + LABEL_WIDTH, font, color: INK, size: BODY_SIZE });
      runs.push({ drop: LINE_HEIGHT, strokes });
    }
    runs.push(gap(3));
    return runs;
  };

  // Yes/No and agreement answers: the answer first, then the full question beside it.
  const statement = (answer: string, label: string): Run[] => {
    const lines = wrap(label, font, BODY_SIZE, CONTENT_WIDTH - ANSWER_WIDTH);
    const runs: Run[] = lines.map((item, index) => {
      const strokes: Stroke[] = [{ text: item, x: MARGIN + ANSWER_WIDTH, font, color: INK, size: BODY_SIZE }];
      if (index === 0) {
        strokes.unshift({
          text: answer.toUpperCase(),
          x: MARGIN,
          font: bold,
          color: answer === "Yes" ? FLAG : INK,
          size: BODY_SIZE,
        });
      }
      return { drop: LINE_HEIGHT, strokes };
    });
    runs.push(gap(3));
    return runs;
  };

  // Free-text answers whose question is too long for the label column.
  const longRow = (label: string, value: string): Run[] => [
    ...textLines(wrap(label, bold, BODY_SIZE, CONTENT_WIDTH), MARGIN, bold, INK),
    ...textLines(wrap(value, font, BODY_SIZE, CONTENT_WIDTH - 14), MARGIN + 14, font, INK),
    gap(3),
  ];

  const entry = (field: FieldDef, value: string): Run[] => {
    const shown = displayValue(field, value);
    if (field.type === "yesno" || field.type === "ack") return statement(shown, field.label);
    if (field.label.length > LONG_LABEL) return longRow(field.label, shown);
    return row(field.label, shown);
  };

  paint([
    ...heading("Enlistment application", 20),
    ...row("Reference", lead.id),
    ...row("Recruiter", recruiterName),
    ...row("Submitted", formatTimestamp(lead.createdAt)),
    ...row("Status", lead.status),
    ...textLines(["Questions the applicant did not answer or that did not apply are left out."], MARGIN, font, MUTED),
  ]);

  for (const section of SECTIONS) {
    const answered = section.fields.filter((field) => (lead.answers[field.key] ?? "") !== "");
    if (answered.length === 0) continue;
    let lastGroup: string | undefined;
    let pendingHeading = true;
    for (const field of answered) {
      const runs: Run[] = [];
      if (pendingHeading) runs.push(...heading(section.title, 13, 10));
      if (field.group && field.group !== lastGroup) runs.push(...subheading(field.group));
      runs.push(...entry(field, lead.answers[field.key]));
      paint(runs);
      pendingHeading = false;
      lastGroup = field.group;
    }
  }

  if (lead.notes.trim() !== "") {
    paint([...heading("Recruiter notes", 13, 10), ...textLines(wrap(lead.notes, font, BODY_SIZE, CONTENT_WIDTH), MARGIN, font, INK)]);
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
