import type { IncomingMessage } from "node:http";

export const PEER_HEADER = "x-rl-peer-address";

const INSTALLED = Symbol.for("recruiter-leads.peer-header.installed");

type Emit = (event: string | symbol, ...args: unknown[]) => boolean;

// Next.js only fills X-Forwarded-For from the socket when the client did not send one, and offers no API for the
// connecting address, so a client-controlled header cannot be told apart from a real one. This stamps every incoming
// request with the real socket address under a header of our own, overwriting anything the client sent.
export function installPeerHeader(server: { prototype: object }): void {
  const proto = server.prototype as { emit: Emit } & Record<symbol, unknown>;
  if (proto[INSTALLED]) return;
  const original = proto.emit;
  proto.emit = function emitWithPeer(this: unknown, event: string | symbol, ...args: unknown[]): boolean {
    if (event === "request") {
      const req = args[0] as IncomingMessage | undefined;
      if (req?.headers) {
        const peer = req.socket?.remoteAddress;
        if (peer) req.headers[PEER_HEADER] = peer;
        else delete req.headers[PEER_HEADER];
      }
    }
    return original.call(this, event, ...args);
  };
  proto[INSTALLED] = true;
}
