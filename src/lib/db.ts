import { mkdirSync } from "node:fs";
import path from "node:path";
import { loadKey } from "@/lib/crypto";
import { createStore, openDatabase, type Store } from "@/lib/store";

const globalStore = globalThis as unknown as { __recruiterStore?: Store };

export function getStore(): Store {
  if (!globalStore.__recruiterStore) {
    const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "app.db");
    mkdirSync(path.dirname(file), { recursive: true });
    const key = loadKey(process.env.APP_ENCRYPTION_KEY);
    globalStore.__recruiterStore = createStore(openDatabase(file), key);
  }
  return globalStore.__recruiterStore;
}
