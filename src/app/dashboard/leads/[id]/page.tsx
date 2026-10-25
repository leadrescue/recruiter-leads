import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/db";
import { FIELDS } from "@/lib/form-schema";
import { formatTimestamp } from "@/lib/format";
import { requireRecruiter } from "@/lib/session";
import { LeadEditor } from "./lead-editor";

const SECTIONS = [...new Set(FIELDS.map((f) => f.section))];

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const recruiter = await requireRecruiter();
  const { id } = await params;
  const lead = getStore().getLead(id, recruiter.id);
  if (!lead) notFound();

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
          <p className="muted">Submitted {formatTimestamp(lead.createdAt)}</p>
        </div>
        <a className="button" href={`/dashboard/leads/${lead.id}/pdf`} download>
          Download PDF
        </a>
      </header>

      {SECTIONS.map((section) => (
        <section key={section} className="card">
          <h2>{section}</h2>
          <dl className="answers">
            {FIELDS.filter((f) => f.section === section).map((field) => (
              <div key={field.key}>
                <dt>{field.label}</dt>
                <dd>{lead.answers[field.key] || "-"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <LeadEditor id={lead.id} status={lead.status} notes={lead.notes} />
    </main>
  );
}
