import { notFound } from "next/navigation";
import { getStore } from "@/lib/db";
import { ApplicationForm } from "./application-form";

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const recruiter = getStore().getRecruiterBySlug(slug);
  if (!recruiter) notFound();

  return (
    <main className="container narrow">
      <h1>Application worksheet</h1>
      <p className="muted">
        Your answers are sent to {recruiter.name} so they can follow up with you. Give truthful answers. Do not enter your
        Social Security number or other ID numbers on this form.
      </p>
      <ApplicationForm slug={recruiter.slug} />
    </main>
  );
}
