import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/db";
import { SECTIONS, displayValue } from "@/lib/form-schema";
import type { FieldDef } from "@/lib/form-types";
import { formatTimestamp } from "@/lib/format";
import { requireRecruiter } from "@/lib/session";
import type { LeadAnswers } from "@/lib/types";
import { LeadEditor } from "./lead-editor";

const isYes = (field: FieldDef, answers: LeadAnswers) => field.type === "yesno" && answers[field.key] === "Y";

function Entry({ field, value }: { field: FieldDef; value: string }) {
  if (field.type === "yesno" || field.type === "ack") {
    const yes = value === "Y" && field.type === "yesno";
    return (
      <div className="qa">
        <span className={`badge${yes ? " badge-yes" : ""}`}>{displayValue(field, value)}</span>
        <span>{field.label}</span>
      </div>
    );
  }
  return (
    <div className="kv">
      <span className="muted">{field.label}</span>
      <span>{displayValue(field, value)}</span>
    </div>
  );
}

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const recruiter = await requireRecruiter();
  const { id } = await params;
  const lead = getStore().getLead(id, recruiter.id);
  if (!lead) notFound();

  const answered = SECTIONS.map((section) => ({
    section,
    fields: section.fields.filter((field) => (lead.answers[field.key] ?? "") !== ""),
  })).filter(({ fields }) => fields.length > 0);

  const flagged = answered
    .map(({ section, fields }) => ({ section, fields: fields.filter((field) => isYes(field, lead.answers)) }))
    .filter(({ fields }) => fields.length > 0);
  const flagCount = flagged.reduce((total, { fields }) => total + fields.length, 0);

  return (
    <main className="container">
      <p>
        <Link href="/dashboard">&larr; All leads</Link>
      </p>
      <header className="bar">
        <div>
          <h1>
            {lead.answers.firstName} {lead.answers.lastName}
          </h1>
          <p className="muted">
            Submitted {formatTimestamp(lead.createdAt)} &middot; {lead.answers.email}
          </p>
        </div>
        <a className="button" href={`/dashboard/leads/${lead.id}/pdf`} download>
          Download PDF
        </a>
      </header>

      <LeadEditor id={lead.id} status={lead.status} notes={lead.notes} />

      <details className="card" open>
        <summary>
          Answered &ldquo;Yes&rdquo; ({flagCount})
        </summary>
        {flagCount === 0 ? (
          <p className="muted">No questions were answered Yes.</p>
        ) : (
          flagged.map(({ section, fields }) => (
            <div key={section.id} className="stack">
              <h3>{section.title}</h3>
              <div>
                {fields.map((field) => (
                  <Entry key={field.key} field={field} value={lead.answers[field.key]} />
                ))}
              </div>
            </div>
          ))
        )}
      </details>

      {answered.map(({ section, fields }) => {
        const yes = fields.filter((field) => isYes(field, lead.answers)).length;
        let lastGroup: string | undefined;
        return (
          <details key={section.id} className="card" open={section.id === "personal"}>
            <summary>
              {section.title} <span className="muted">&middot; {fields.length} answered{yes > 0 ? `, ${yes} Yes` : ""}</span>
            </summary>
            <div>
              {fields.map((field) => {
                const heading = field.group && field.group !== lastGroup ? <h3 className="group-title">{field.group}</h3> : null;
                lastGroup = field.group;
                return (
                  <div key={field.key}>
                    {heading}
                    <Entry field={field} value={lead.answers[field.key]} />
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </main>
  );
}
