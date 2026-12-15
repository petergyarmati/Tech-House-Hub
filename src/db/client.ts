import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

/**
 * Creates a Drizzle client for a Postgres connection string.
 * Works with a local Postgres and with Neon (use the pooled connection string
 * on serverless hosts such as Vercel).
 */
export function createDb(connectionString: string, options: { max?: number } = {}) {
  const sqlClient = postgres(connectionString, {
    max: options.max ?? 5,
    // Neon's pooler (PgBouncer, transaction mode) does not support prepared statements.
    prepare: false,
  });
  return { db: drizzle(sqlClient, { schema }), sql: sqlClient };
}

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and set a Postgres connection string.",
    );
  }
  return url;
}
