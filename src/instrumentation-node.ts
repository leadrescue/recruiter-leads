import { Server } from "node:http";
import { bootstrapAdmin } from "@/lib/bootstrap";
import { getStore } from "@/lib/db";
import { installPeerHeader } from "@/lib/peer-header";

export async function registerNode(): Promise<void> {
  installPeerHeader(Server);

  try {
    const result = await bootstrapAdmin(getStore(), process.env);
    if (result === "created") {
      console.log("Created the first admin account from the BOOTSTRAP_ADMIN_* settings. Remove those settings now.");
    }
  } catch (error) {
    console.error("Could not set up the first admin:", error instanceof Error ? error.message : "unknown error");
  }
}
