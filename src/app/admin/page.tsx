import Link from "next/link";
import { getStore } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { CreateRecruiterForm } from "./create-recruiter-form";
import { ResetPasswordForm } from "./reset-password-form";

export default async function AdminPage() {
  const admin = await requireAdmin();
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
                <th>Password</th>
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
                  <td>
                    {recruiter.id === admin.id ? (
                      <span className="muted">This is you</span>
                    ) : (
                      <ResetPasswordForm recruiterId={recruiter.id} name={recruiter.name} />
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
