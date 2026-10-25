import { EventEmitter } from "node:events";
import { describe, expect, test } from "vitest";
import { PEER_HEADER, installPeerHeader } from "@/lib/peer-header";

function request(remoteAddress: string | undefined, headers: Record<string, string> = {}) {
  return { headers: { ...headers }, socket: { remoteAddress } };
}

describe("installPeerHeader", () => {
  test("records the connecting address on every request", () => {
    class Server extends EventEmitter {}
    installPeerHeader(Server);
    const server = new Server();
    let seen: unknown;
    server.on("request", (req) => (seen = req.headers[PEER_HEADER]));
    server.emit("request", request("203.0.113.9"), {});
    expect(seen).toBe("203.0.113.9");
  });

  test("overwrites a value the client tried to send", () => {
    class Server extends EventEmitter {}
    installPeerHeader(Server);
    const server = new Server();
    let seen: unknown;
    server.on("request", (req) => (seen = req.headers[PEER_HEADER]));
    server.emit("request", request("203.0.113.9", { [PEER_HEADER]: "6.6.6.6" }), {});
    expect(seen).toBe("203.0.113.9");
  });

  test("removes a client-sent value when the connecting address is unknown", () => {
    class Server extends EventEmitter {}
    installPeerHeader(Server);
    const server = new Server();
    let headers: Record<string, string> = {};
    server.on("request", (req) => (headers = req.headers));
    server.emit("request", request(undefined, { [PEER_HEADER]: "6.6.6.6" }), {});
    expect(PEER_HEADER in headers).toBe(false);
  });

  test("leaves other headers and other events alone", () => {
    class Server extends EventEmitter {}
    installPeerHeader(Server);
    const server = new Server();
    let headers: Record<string, string> = {};
    let closed = 0;
    server.on("request", (req) => (headers = req.headers));
    server.on("close", () => (closed += 1));
    server.emit("request", request("203.0.113.9", { "x-forwarded-for": "1.2.3.4" }), {});
    expect(headers["x-forwarded-for"]).toBe("1.2.3.4");
    expect(server.emit("close")).toBe(true);
    expect(closed).toBe(1);
    expect(server.emit("nothing-listens")).toBe(false);
  });

  test("installing twice does not wrap twice", () => {
    class Server extends EventEmitter {}
    installPeerHeader(Server);
    const once = Server.prototype.emit;
    installPeerHeader(Server);
    expect(Server.prototype.emit).toBe(once);
  });
});
