import Link from "next/link";
import { getStore } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { CreateRecruiterForm } from "./create-recruiter-form";
import { RemoveRecruiterForm } from "./remove-recruiter-form";
import { ResetPasswordForm } from "./reset-password-form";

type Notice = { removed?: string; moved?: string; to?: string };

function noticeText({ removed, moved, to }: Notice): string | undefined {
  if (typeof removed !== "string" || removed === "") return undefined;
  const count = Number(moved);
  const movedText =
    Number.isInteger(count) && count > 0 && typeof to === "string" && to !== ""
      ? ` ${count} ${count === 1 ? "application was" : "applications were"} moved to ${to}.`
      : "";
  return `Removed ${removed}.${movedText}`;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<Notice> }) {
  const admin = await requireAdmin();
  const notice = noticeText(await searchParams);
  const recruiters = getStore().listRecruiterSummaries();

  return (
    <main className="container">
      <p>
        <Link href="/dashboard">&larr; Back to my leads</Link>
      </p>
      <header>
        <h1>Recruiters</h1>
        <p className="muted">Create accounts and see how many applications each recruiter has received.</p>
      </header>

      {notice ? (
        <p role="status" className="card">
          {notice}
        </p>
      ) : null}

      <CreateRecruiterForm />

      <section className="stack">
        <h2>
          {recruiters.length} {recruiters.length === 1 ? "account" : "accounts"}
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Application link</th>
                <th>Leads</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {recruiters.map((recruiter) => (
                <tr key={recruiter.id}>
                  <td>{recruiter.name}</td>
                  <td>{recruiter.email}</td>
                  <td>{recruiter.role}</td>
                  <td>
                    <Link href={`/apply/${recruiter.slug}`}>/apply/{recruiter.slug}</Link>
                  </td>
                  <td>{recruiter.leadCount}</td>
                  <td className="actions">
                    {recruiter.id === admin.id ? (
                      <span className="muted">This is you</span>
                    ) : (
                      <div className="stack">
                        <ResetPasswordForm recruiterId={recruiter.id} name={recruiter.name} />
                        <RemoveRecruiterForm
                          recruiterId={recruiter.id}
                          name={recruiter.name}
                          leadCount={recruiter.leadCount}
                          others={recruiters
                            .filter((other) => other.id !== recruiter.id)
                            .map((other) => ({ id: other.id, name: other.name }))}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
