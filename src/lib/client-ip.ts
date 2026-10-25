import { headers } from "next/headers";
import { parseTrustedHops, resolveClientAddress } from "@/lib/client-address";
import { PEER_HEADER } from "@/lib/peer-header";

// The address to rate limit on: the connecting socket, or with TRUSTED_PROXY_HOPS set, the hop the proxy appended.
// Used for rate limiting only, never for access control.
export async function clientKey(): Promise<string> {
  const h = await headers();
  return resolveClientAddress({
    peer: h.get(PEER_HEADER) ?? undefined,
    forwardedFor: h.get("x-forwarded-for") ?? undefined,
    trustedHops: parseTrustedHops(process.env.TRUSTED_PROXY_HOPS),
  });
}
