// Whether the request reached us over HTTPS, from the first value of X-Forwarded-Proto (Next.js fills it from the
// connection, and a proxy sets it for the real client). A browser drops a Secure cookie on plain HTTP, so the flag must
// follow the request and not just NODE_ENV. A client that fakes the header only affects its own cookie.
export function isSecureRequest(forwardedProto: string | null | undefined): boolean {
  return forwardedProto?.split(",")[0]?.trim().toLowerCase() === "https";
}
