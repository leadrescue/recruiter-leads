export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { getStore } = await import("@/lib/db");
  const { bootstrapAdmin } = await import("@/lib/bootstrap");
  try {
    const result = await bootstrapAdmin(getStore(), process.env);
    if (result === "created") {
      console.log("Created the first admin account from the BOOTSTRAP_ADMIN_* settings. Remove those settings now.");
    }
  } catch (error) {
    console.error("Could not set up the first admin:", error instanceof Error ? error.message : "unknown error");
  }
}
