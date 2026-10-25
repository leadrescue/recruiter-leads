import { getStore } from "@/lib/db";

export async function GET() {
  try {
    getStore().listRecruiterSummaries();
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
