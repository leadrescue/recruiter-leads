import { getStore } from "@/lib/db";
import { renderLeadPdf } from "@/lib/pdf";
import { getCurrentRecruiter } from "@/lib/session";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const recruiter = await getCurrentRecruiter();
  if (!recruiter) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const lead = getStore().getLead(id, recruiter.id);
  if (!lead) return new Response("Not found", { status: 404 });

  const bytes = await renderLeadPdf(lead, recruiter.name);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="application-${lead.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
