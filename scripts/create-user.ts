import { generateTemporaryPassword } from "@/lib/crypto";
import { parseArgs } from "node:util";
import { getStore } from "@/lib/db";
import type { Role } from "@/lib/types";

const { values } = parseArgs({
  options: {
    name: { type: "string" },
    email: { type: "string" },
    slug: { type: "string" },
    role: { type: "string", default: "recruiter" },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!values.name || !values.email || !values.slug) {
  fail('Usage: npm run user:create -- --name "Jane Smith" --email jane@example.com --slug jane-smith [--role admin|recruiter]');
}
if (values.role !== "recruiter" && values.role !== "admin") {
  fail('--role must be "recruiter" or "admin"');
}

const suppliedPassword = process.env.NEW_USER_PASSWORD;
const password = suppliedPassword ?? generateTemporaryPassword();

async function main(name: string, email: string, slug: string, role: Role): Promise<void> {
  try {
    const recruiter = await getStore().createRecruiter({ name, email, slug, password, role });
    console.log(`Created ${recruiter.role} "${recruiter.name}" <${recruiter.email}>`);
    console.log(`Application link path: /apply/${recruiter.slug}`);
    if (!suppliedPassword) {
      console.log(`Temporary password (shown once, share it securely): ${password}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fail(message.includes("UNIQUE") ? "That email or slug is already in use." : message);
  }
}

void main(values.name, values.email, values.slug, values.role);
