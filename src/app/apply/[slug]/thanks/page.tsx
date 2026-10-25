import { notFound, redirect } from "next/navigation";
import { getStore } from "@/lib/db";

// Only shown right after an application was really stored: the link carries the new lead's id and it must exist.
export default async function ThanksPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const { slug } = await params;
  const { ref } = await searchParams;
  const store = getStore();
  const recruiter = store.getRecruiterBySlug(slug);
  if (!recruiter) notFound();

  const leadId = typeof ref === "string" ? ref : undefined;
  if (!leadId || !store.leadExists(leadId, recruiter.id)) {
    redirect(`/apply/${encodeURIComponent(recruiter.slug)}`);
  }

  return (
    <main className="container narrow">
      <h1>Thank you</h1>
      <p>Your application was sent. Your recruiter will contact you using the email or phone you gave.</p>
    </main>
  );
}
