"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { generateTemporaryPassword } from "@/lib/crypto";
import { getStore } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/slug";
import type { RemoveRecruiterResult, Role } from "@/lib/types";

export type CreateState = {
  readonly error?: string;
  readonly values?: Readonly<Record<string, string>>;
  readonly created?: {
    readonly name: string;
    readonly email: string;
    readonly slug: string;
    readonly role: Role;
    readonly temporaryPassword?: string;
  };
};

export type ResetState = {
  readonly error?: string;
  readonly reset?: {
    readonly name: string;
    readonly email: string;
    readonly temporaryPassword: string;
  };
};

export type RemoveState = { readonly error?: string; readonly leadCount?: number };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function createRecruiter(_prev: CreateState, formData: FormData): Promise<CreateState> {
  await requireAdmin();

  const name = text(formData, "name");
  const email = text(formData, "email");
  const role: Role = text(formData, "role") === "admin" ? "admin" : "recruiter";
  const slug = text(formData, "slug").toLowerCase() || slugify(name);
  const chosenPassword = String(formData.get("password") ?? "");
  const values = { name, email, slug: text(formData, "slug"), role };

  if (!slug) return { error: "Enter a link name using letters or digits.", values };

  const temporaryPassword = chosenPassword === "" ? generateTemporaryPassword() : undefined;
  try {
    await getStore().createRecruiter({
      name,
      email,
      slug,
      password: temporaryPassword ?? chosenPassword,
      role,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create the account.";
    return {
      error: message.includes("UNIQUE") ? "That email or link name is already in use." : message,
      values,
    };
  }

  revalidatePath("/admin");
  return { created: { name, email, slug, role, temporaryPassword } };
}

// Gives a recruiter a new temporary password and signs them out everywhere. An admin cannot reset their own password here:
// that would sign them out before they could read the new one.
export async function resetRecruiterPassword(recruiterId: string): Promise<ResetState> {
  const admin = await requireAdmin();
  if (recruiterId === admin.id) {
    return { error: "You cannot reset your own password here. Ask another admin to do it." };
  }

  const store = getStore();
  const target = store.listRecruiterSummaries().find((recruiter) => recruiter.id === recruiterId);
  if (!target) return { error: "That account no longer exists." };

  const temporaryPassword = generateTemporaryPassword();
  try {
    if (!(await store.resetPassword(target.id, temporaryPassword))) return { error: "That account no longer exists." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not reset the password." };
  }

  console.log(`Password reset for "${target.slug}" by admin "${admin.slug}"`);
  revalidatePath("/admin");
  return { reset: { name: target.name, email: target.email, temporaryPassword } };
}

function removalError(result: Extract<RemoveRecruiterResult, { ok: false }>, name: string): string {
  switch (result.reason) {
    case "self":
      return "You cannot remove your own account.";
    case "last-admin":
      return "The last admin cannot be removed.";
    case "not-found":
      return "That account no longer exists.";
    case "invalid-target":
      return "Choose another recruiter to receive the applications.";
    case "has-leads":
      return `${name} has ${result.leadCount} ${result.leadCount === 1 ? "application" : "applications"}. Choose another recruiter to move them to (reassign), or cancel.`;
  }
}

// Removes a recruiter. Their applications are never deleted: if they have any, another recruiter must be chosen to take
// them, otherwise nothing happens. The admin check runs first, on the server.
export async function removeRecruiter(recruiterId: string, _prev: RemoveState, formData: FormData): Promise<RemoveState> {
  const admin = await requireAdmin();
  const reassignToId = text(formData, "reassignTo") || undefined;
  const store = getStore();
  const accounts = store.listRecruiterSummaries();
  const target = accounts.find((account) => account.id === recruiterId);
  const newOwner = reassignToId ? accounts.find((account) => account.id === reassignToId) : undefined;

  const result = store.removeRecruiter(recruiterId, { actingAdminId: admin.id, reassignToId });
  if (!result.ok) {
    // The page may have been open for a while, so every refusal says how many applications there are right now.
    const leadCount = result.reason === "has-leads" ? result.leadCount : target?.leadCount;
    return { error: removalError(result, target?.name ?? "This recruiter"), ...(leadCount === undefined ? {} : { leadCount }) };
  }

  console.log(
    `Recruiter "${result.removed.slug}" removed by admin "${admin.slug}"` +
      (result.reassigned > 0 ? `; ${result.reassigned} applications moved to "${newOwner?.slug ?? "unknown"}"` : ""),
  );
  revalidatePath("/admin");
  const notice = new URLSearchParams({ removed: result.removed.name, moved: String(result.reassigned) });
  if (result.reassigned > 0 && newOwner) notice.set("to", newOwner.name);
  redirect(`/admin?${notice}`);
}
