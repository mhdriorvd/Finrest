import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export type FinrestD1 = D1Database;

let testDbOverride: FinrestD1 | null = null;

// Allows Vitest integration suites to inject an in-memory SQLite D1 adapter.
export function setTestD1Database(db: FinrestD1 | null): void {
  testDbOverride = db;
}

export async function getD1(): Promise<FinrestD1> {
  if (testDbOverride) {
    return testDbOverride;
  }
  const { env } = await import("cloudflare:workers");
  if (!env.DB) {
    throw new Error("Cloudflare D1 binding DB is not configured in wrangler.jsonc.");
  }
  return env.DB;
}

export async function getDb() {
  const d1 = await getD1();
  return drizzle(d1, { schema });
}

export function createDbFromD1(d1: FinrestD1) {
  return drizzle(d1, { schema });
}

export async function runAtomicBatch(
  d1: FinrestD1,
  statements: D1PreparedStatement[]
): Promise<D1Result[]> {
  if (statements.length === 0) {
    return [];
  }
  return d1.batch(statements);
}

export { schema };
