import { isIP } from "node:net";

const MAX_TRUSTED_HOPS = 10;
const IPV4_MAPPED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;

// How many reverse proxies in front of the app append to X-Forwarded-For. 0 means the app is reached directly.
export function parseTrustedHops(value: string | undefined): number {
  const trimmed = value?.trim();
  if (!trimmed || !/^\d{1,2}$/.test(trimmed)) return 0;
  const hops = Number(trimmed);
  return hops <= MAX_TRUSTED_HOPS ? hops : 0;
}

function normalizeAddress(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/^\[|\]$/g, "");
  if (!trimmed) return undefined;
  const address = IPV4_MAPPED.exec(trimmed)?.[1] ?? trimmed;
  return isIP(address) === 0 ? undefined : address;
}

export type AddressSources = {
  // The address that actually connected to the app (the socket), never a header sent by the client.
  readonly peer: string | undefined;
  readonly forwardedFor: string | undefined;
  readonly trustedHops: number;
};

// The address to rate limit on. With no trusted proxy this is the socket address. With N trusted proxies it is the entry
// the Nth proxy from the app appended, counted from the right, so anything a client puts earlier in the header is ignored.
export function resolveClientAddress({ peer, forwardedFor, trustedHops }: AddressSources): string {
  if (trustedHops > 0) {
    const hops = (forwardedFor ?? "")
      .split(",")
      .map((hop) => hop.trim())
      .filter(Boolean);
    if (hops.length >= trustedHops) {
      const fromProxy = normalizeAddress(hops[hops.length - trustedHops]);
      if (fromProxy) return fromProxy;
    }
  }
  return normalizeAddress(peer) ?? "unknown";
}
