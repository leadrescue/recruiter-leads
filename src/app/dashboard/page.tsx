import Link from "next/link";
import { getStore } from "@/lib/db";
import { formatTimestamp, statusLabel } from "@/lib/format";
import { configuredOrigin } from "@/lib/origin";
import { requireRecruiter } from "@/lib/session";
import { logout } from "../login/actions";
import { ApplyLink } from "./apply-link";

export default async function DashboardPage() {
  const recruiter = await requireRecruiter();
  const { leads, unreadable } = getStore().listLeadReport(recruiter.id);
  const waiting = leads.filter((lead) => lead.status === "new").length;

  return (
    <main className="container">
      <header className="bar">
        <div>
          <h1>Your leads</h1>
          <p className="muted">Signed in as {recruiter.name}</p>
        </div>
        <div className="bar">
          {recruiter.role === "admin" ? (
            <Link className="button secondary" href="/admin">
              Admin
            </Link>
          ) : null}
          <form action={logout}>
            <button type="submit" className="button secondary">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <section className="card stack">
        <h2>Your application link</h2>
        <p className="muted">Send this link to people you recruit. Their answers appear below.</p>
        <ApplyLink slug={recruiter.slug} origin={configuredOrigin(process.env.PUBLIC_ORIGIN)} />
      </section>

      {unreadable.length > 0 ? (
        <p role="alert" className="card error">
          {unreadable.length} {unreadable.length === 1 ? "application" : "applications"} could not be read and{" "}
          {unreadable.length === 1 ? "is" : "are"} not shown. Please tell your administrator. Reference:{" "}
          {unreadable.map((lead) => lead.id).join(", ")}
        </p>
      ) : null}

      <section className="stack">
        <div className="bar">
          <h2>
            {leads.length} {leads.length === 1 ? "application" : "applications"}
            {waiting > 0 ? <span className="muted"> ({waiting} new)</span> : null}
          </h2>
          <a className="button secondary" href="/dashboard/export" download>
            Download all as PDF
          </a>
        </div>

        {leads.length === 0 ? (
          <p className="card muted">No applications yet. Share your link to get started.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Submitted</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <Link href={`/dashboard/leads/${lead.id}`}>
                        {lead.answers.lastName}, {lead.answers.firstName}
                      </Link>
                    </td>
                    <td>{lead.answers.email}</td>
                    <td>{formatTimestamp(lead.createdAt)}</td>
                    <td>
                      <span className={`badge badge-${lead.status}`}>{statusLabel(lead.status)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
