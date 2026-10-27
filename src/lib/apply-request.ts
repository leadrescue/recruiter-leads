import { processApplication, type ApplyDeps } from "@/lib/apply";
import { readLimitedText } from "@/lib/read-body";

export const MAX_BODY_BYTES = 256 * 1024;

const MESSAGES = {
  rateLimited: "Too many submissions from your network. Please try again later.",
  blocked: "We could not send this application. Please try submitting it again.",
  unknownRecruiter: "This application link is not valid.",
  notJson: "Send the application as JSON.",
  tooLarge: "That submission is too large.",
  unreadable: "We could not read that submission.",
} as const;

function reply(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const badRequest = (status: number, message: string) => reply(status, { kind: "bad-request", message });

// Only text answers are kept; anything else is dropped and so shows up as missing or invalid. A null-prototype object keeps a
// key like "__proto__" harmless.
function parseValues(text: string): Record<string, string> | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;
  const raw = (parsed as { values?: unknown }).values;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;

  const values: Record<string, string> = Object.create(null);
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

// The public application endpoint. Its address does not change between deployments, unlike a server action, so a form
// that was opened before a deploy still works when it is submitted afterwards.
export async function handleApplyRequest(request: Request, slug: string, deps: ApplyDeps): Promise<Response> {
  // Browsers only send JSON across sites after asking permission first, which this endpoint never grants.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return badRequest(415, MESSAGES.notJson);
  }
  const text = await readLimitedText(request, MAX_BODY_BYTES);
  if (text === undefined) return badRequest(413, MESSAGES.tooLarge);
  const values = parseValues(text);
  if (!values) return badRequest(400, MESSAGES.unreadable);

  const outcome = processApplication(deps, slug, values);
  switch (outcome.kind) {
    case "stored":
      return reply(200, {
        kind: "stored",
        redirectTo: `/apply/${encodeURIComponent(outcome.slug)}/thanks?ref=${encodeURIComponent(outcome.leadId)}`,
      });
    case "invalid":
      return reply(422, { kind: "invalid", errors: outcome.errors });
    case "rate-limited":
      return reply(429, { kind: "rate-limited", message: MESSAGES.rateLimited });
    case "blocked":
      return reply(400, { kind: "blocked", message: MESSAGES.blocked });
    case "unknown-recruiter":
      return reply(404, { kind: "unknown-recruiter", message: MESSAGES.unknownRecruiter });
  }
}
