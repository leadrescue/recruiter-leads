import { slugify } from "@/lib/slug";
import type { Store } from "@/lib/store";

type BootstrapEnv = Readonly<Record<string, string | undefined>>;
type BootstrapStore = Pick<Store, "listRecruiterSummaries" | "createRecruiter">;

const MIN_SLUG_LENGTH = 3;

export async function bootstrapAdmin(store: BootstrapStore, env: BootstrapEnv): Promise<"created" | "skipped"> {
  const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || !password) return "skipped";
  if (store.listRecruiterSummaries().length > 0) return "skipped";

  const name = env.BOOTSTRAP_ADMIN_NAME?.trim() || "Admin";
  const slug = slugify(name);
  await store.createRecruiter({
    name,
    email,
    slug: slug.length >= MIN_SLUG_LENGTH ? slug : "admin",
    password,
    role: "admin",
  });
  return "created";
}
