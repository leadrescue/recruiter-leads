import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  decrypt,
  encrypt,
  hashPassword,
  newToken,
  sha256,
  verifyPassword,
} from "@/lib/crypto";
import {
  STATUSES,
  type Lead,
  type LeadAnswers,
  type LeadReport,
  type LeadStatus,
  type Recruiter,
  type RecruiterSummary,
  type RemoveRecruiterResult,
  type Role,
  type UnreadableLead,
} from "@/lib/types";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS recruiters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  slug TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'recruiter')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  recruiter_id TEXT NOT NULL REFERENCES recruiters(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  recruiter_id TEXT NOT NULL REFERENCES recruiters(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('new', 'contacted', 'qualified', 'closed')),
  created_at TEXT NOT NULL,
  payload_enc TEXT NOT NULL,
  notes_enc TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS leads_by_recruiter ON leads (recruiter_id, created_at);
`;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 10;
const MAX_NOTES_LENGTH = 5000;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type Row = Record<string, unknown>;

export type NewRecruiter = {
  readonly name: string;
  readonly email: string;
  readonly slug: string;
  readonly password: string;
  readonly role: Role;
};

export type LeadPatch = { readonly status?: LeadStatus; readonly notes?: string };

export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  return db;
}

function toRecruiter(row: Row): Recruiter {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    slug: String(row.slug),
    role: row.role as Role,
    createdAt: String(row.created_at),
  };
}

export function createStore(db: DatabaseSync, key: Buffer) {
  let dummyHash: Promise<string> | undefined;

  function toLead(row: Row): Lead {
    const notes = decrypt(String(row.notes_enc), key);
    return {
      id: String(row.id),
      recruiterId: String(row.recruiter_id),
      createdAt: String(row.created_at),
      status: row.status as LeadStatus,
      notes,
      answers: JSON.parse(decrypt(String(row.payload_enc), key)) as LeadAnswers,
    };
  }

  async function createRecruiter(input: NewRecruiter): Promise<Recruiter> {
    if (!SLUG_PATTERN.test(input.slug)) {
      throw new Error("Invalid slug: use 3-40 lowercase letters, digits or hyphens");
    }
    if (!EMAIL_PATTERN.test(input.email)) throw new Error("Invalid email");
    if (input.password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    if (input.name.trim() === "") throw new Error("Name is required");
    const passwordHash = await hashPassword(input.password);
    const recruiter: Recruiter = {
      id: randomUUID(),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      slug: input.slug,
      role: input.role,
      createdAt: new Date().toISOString(),
    };
    db.prepare(
      `INSERT INTO recruiters (id, name, email, slug, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      recruiter.id,
      recruiter.name,
      recruiter.email,
      recruiter.slug,
      passwordHash,
      recruiter.role,
      recruiter.createdAt,
    );
    return recruiter;
  }

  // Replaces the password and signs the recruiter out everywhere, so an old session cannot outlive the old password.
  async function resetPassword(recruiterId: string, newPassword: string): Promise<boolean> {
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    const exists = db.prepare("SELECT 1 AS found FROM recruiters WHERE id = ?").get(recruiterId) !== undefined;
    if (!exists) return false;
    const passwordHash = await hashPassword(newPassword);
    db.exec("BEGIN");
    try {
      db.prepare("UPDATE recruiters SET password_hash = ? WHERE id = ?").run(passwordHash, recruiterId);
      db.prepare("DELETE FROM sessions WHERE recruiter_id = ?").run(recruiterId);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return true;
  }

  // Deleting a recruiter row would cascade and delete their leads, so leads are never removed here: they must be moved to
  // another recruiter first, or the removal is refused. Everything happens in one transaction.
  function removeRecruiter(
    id: string,
    { actingAdminId, reassignToId }: { readonly actingAdminId: string; readonly reassignToId?: string },
  ): RemoveRecruiterResult {
    const row = db.prepare("SELECT * FROM recruiters WHERE id = ?").get(id) as Row | undefined;
    if (!row) return { ok: false, reason: "not-found" };
    if (id === actingAdminId) return { ok: false, reason: "self" };
    if (row.role === "admin") {
      const admins = Number((db.prepare("SELECT COUNT(*) AS n FROM recruiters WHERE role = 'admin'").get() as Row).n);
      if (admins <= 1) return { ok: false, reason: "last-admin" };
    }

    const leadCount = Number((db.prepare("SELECT COUNT(*) AS n FROM leads WHERE recruiter_id = ?").get(id) as Row).n);
    if (leadCount > 0) {
      if (!reassignToId) return { ok: false, reason: "has-leads", leadCount };
      const target =
        reassignToId === id ? undefined : db.prepare("SELECT 1 AS found FROM recruiters WHERE id = ?").get(reassignToId);
      if (!target) return { ok: false, reason: "invalid-target" };
    }

    db.exec("BEGIN");
    try {
      if (leadCount > 0 && reassignToId) {
        db.prepare("UPDATE leads SET recruiter_id = ? WHERE recruiter_id = ?").run(reassignToId, id);
      }
      db.prepare("DELETE FROM sessions WHERE recruiter_id = ?").run(id);
      db.prepare("DELETE FROM recruiters WHERE id = ?").run(id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return { ok: true, removed: toRecruiter(row), reassigned: leadCount };
  }

  function getRecruiterBySlug(slug: string): Recruiter | undefined {
    const row = db.prepare("SELECT * FROM recruiters WHERE slug = ?").get(slug) as Row | undefined;
    return row ? toRecruiter(row) : undefined;
  }

  function listRecruiterSummaries(): RecruiterSummary[] {
    const rows = db
      .prepare(
        `SELECT r.*, COUNT(l.id) AS lead_count
         FROM recruiters r LEFT JOIN leads l ON l.recruiter_id = r.id
         GROUP BY r.id ORDER BY r.created_at, r.rowid`,
      )
      .all() as Row[];
    return rows.map((row) => ({ ...toRecruiter(row), leadCount: Number(row.lead_count) }));
  }

  async function authenticate(email: string, password: string): Promise<Recruiter | undefined> {
    const row = db
      .prepare("SELECT * FROM recruiters WHERE email = ?")
      .get(email.trim().toLowerCase()) as Row | undefined;
    // Hash against a dummy when the account is unknown so timing does not reveal which emails exist.
    dummyHash ??= hashPassword("dummy-password-for-timing");
    const stored = row ? String(row.password_hash) : await dummyHash;
    const matches = await verifyPassword(password, stored);
    return row && matches ? toRecruiter(row) : undefined;
  }

  function createSession(recruiterId: string, ttlMs: number = SESSION_TTL_MS): string {
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
    const token = newToken();
    db.prepare("INSERT INTO sessions (token_hash, recruiter_id, expires_at) VALUES (?, ?, ?)").run(
      sha256(token),
      recruiterId,
      Date.now() + ttlMs,
    );
    return token;
  }

  function getSessionRecruiter(token: string): Recruiter | undefined {
    const row = db
      .prepare(
        `SELECT r.* FROM sessions s JOIN recruiters r ON r.id = s.recruiter_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(sha256(token), Date.now()) as Row | undefined;
    return row ? toRecruiter(row) : undefined;
  }

  function deleteSession(token: string): void {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  }

  function insertLead(
    recruiterId: string,
    answers: LeadAnswers,
    createdAt: string = new Date().toISOString(),
  ): Lead {
    const lead: Lead = { id: randomUUID(), recruiterId, createdAt, status: "new", notes: "", answers };
    db.prepare(
      `INSERT INTO leads (id, recruiter_id, status, created_at, payload_enc, notes_enc)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      lead.id,
      recruiterId,
      lead.status,
      createdAt,
      encrypt(JSON.stringify(answers), key),
      encrypt("", key),
    );
    return lead;
  }

  // One damaged row (a bad key, a truncated payload) must not take the whole list down: it is reported, the rest still load.
  function listLeadReport(recruiterId: string): LeadReport {
    const rows = db
      .prepare("SELECT * FROM leads WHERE recruiter_id = ? ORDER BY created_at DESC")
      .all(recruiterId) as Row[];
    const leads: Lead[] = [];
    const unreadable: UnreadableLead[] = [];
    for (const row of rows) {
      try {
        leads.push(toLead(row));
      } catch {
        unreadable.push({ id: String(row.id), createdAt: String(row.created_at) });
      }
    }
    return { leads, unreadable };
  }

  function listLeads(recruiterId: string): readonly Lead[] {
    return listLeadReport(recruiterId).leads;
  }

  function leadExists(id: string, recruiterId: string): boolean {
    return db.prepare("SELECT 1 AS found FROM leads WHERE id = ? AND recruiter_id = ?").get(id, recruiterId) !== undefined;
  }

  function getLead(id: string, recruiterId: string, options: { admin?: boolean } = {}): Lead | undefined {
    const row = (
      options.admin
        ? db.prepare("SELECT * FROM leads WHERE id = ?").get(id)
        : db.prepare("SELECT * FROM leads WHERE id = ? AND recruiter_id = ?").get(id, recruiterId)
    ) as Row | undefined;
    return row ? toLead(row) : undefined;
  }

  function updateLead(id: string, recruiterId: string, patch: LeadPatch): boolean {
    if (patch.status !== undefined && !STATUSES.includes(patch.status)) {
      throw new Error("Unknown status");
    }
    if (patch.notes !== undefined && patch.notes.length > MAX_NOTES_LENGTH) {
      throw new Error(`Notes must be under ${MAX_NOTES_LENGTH} characters`);
    }
    const sets: string[] = [];
    const values: string[] = [];
    if (patch.status !== undefined) {
      sets.push("status = ?");
      values.push(patch.status);
    }
    if (patch.notes !== undefined) {
      sets.push("notes_enc = ?");
      values.push(encrypt(patch.notes, key));
    }
    if (sets.length === 0) return false;
    const result = db
      .prepare(`UPDATE leads SET ${sets.join(", ")} WHERE id = ? AND recruiter_id = ?`)
      .run(...values, id, recruiterId);
    return Number(result.changes) > 0;
  }

  function deleteLead(id: string, recruiterId: string): boolean {
    const result = db.prepare("DELETE FROM leads WHERE id = ? AND recruiter_id = ?").run(id, recruiterId);
    return Number(result.changes) > 0;
  }

  return {
    createRecruiter,
    resetPassword,
    removeRecruiter,
    getRecruiterBySlug,
    listRecruiterSummaries,
    authenticate,
    createSession,
    getSessionRecruiter,
    deleteSession,
    insertLead,
    listLeads,
    listLeadReport,
    leadExists,
    getLead,
    updateLead,
    deleteLead,
  };
}

export type Store = ReturnType<typeof createStore>;
