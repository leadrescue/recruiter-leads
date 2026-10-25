import { notFound } from "next/navigation";
import { getStore } from "@/lib/db";
import { ApplicationForm } from "./application-form";

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const recruiter = getStore().getRecruiterBySlug(slug);
  if (!recruiter) notFound();

  return (
    <main className="container narrow">
      <header>
        <h1>Enlistment application</h1>
        <p className="muted">
          Your answers are sent to {recruiter.name}. This form does not ask for your Social Security number or driver&apos;s
          license number. Please do not type them anywhere.
        </p>
      </header>
      <ApplicationForm slug={recruiter.slug} />
    </main>
  );
}
