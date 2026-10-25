import { getStore } from "@/lib/db";
import { renderLeadsPdf } from "@/lib/pdf";
import { getCurrentRecruiter } from "@/lib/session";

export async function GET() {
  const recruiter = await getCurrentRecruiter();
  if (!recruiter) return new Response("Unauthorized", { status: 401 });

  const bytes = await renderLeadsPdf(getStore().listLeads(recruiter.id), recruiter.name);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="applications-${recruiter.slug}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
