import { headers } from "next/headers";

// Only trustworthy behind a reverse proxy that overwrites X-Forwarded-For; used for rate limiting, never for access control.
export async function clientKey(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || "unknown";
}
