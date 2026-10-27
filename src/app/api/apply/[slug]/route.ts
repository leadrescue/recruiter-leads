import { handleApplyRequest } from "@/lib/apply-request";
import { clientKey } from "@/lib/client-ip";
import { getStore } from "@/lib/db";
import { createRateLimiter } from "@/lib/rate-limit";

const ONE_HOUR_MS = 60 * 60 * 1000;
const limiter = createRateLimiter({ max: 10, windowMs: ONE_HOUR_MS });

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  return handleApplyRequest(request, slug, { store: getStore(), limiter, address: await clientKey() });
}
