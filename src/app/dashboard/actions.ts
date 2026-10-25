"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getStore } from "@/lib/db";
import { requireRecruiter } from "@/lib/session";
import { STATUSES, type LeadStatus } from "@/lib/types";

export type UpdateState = { readonly message?: string; readonly error?: string };

function toStatus(value: FormDataEntryValue | null): LeadStatus | undefined {
  return STATUSES.find((s) => s === value);
}

export async function updateLead(id: string, _prev: UpdateState, formData: FormData): Promise<UpdateState> {
  const recruiter = await requireRecruiter();
  const status = toStatus(formData.get("status"));
  if (!status) return { error: "Choose a valid status." };
  const notes = String(formData.get("notes") ?? "");

  try {
    const saved = getStore().updateLead(id, recruiter.id, { status, notes });
    if (!saved) return { error: "Lead not found." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save." };
  }
  revalidatePath(`/dashboard/leads/${id}`);
  revalidatePath("/dashboard");
  return { message: "Saved." };
}

export async function deleteLead(id: string): Promise<void> {
  const recruiter = await requireRecruiter();
  getStore().deleteLead(id, recruiter.id);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
