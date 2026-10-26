"use server";

import { revalidatePath } from "next/cache";
import { generateTemporaryPassword } from "@/lib/crypto";
import { getStore } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/slug";
import type { Role } from "@/lib/types";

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
