"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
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

  const temporaryPassword = chosenPassword === "" ? randomBytes(12).toString("base64url") : undefined;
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
