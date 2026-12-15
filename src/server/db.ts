import "server-only";
import { createDb, requireDatabaseUrl, type Database } from "@/db/client";

// Reuse one pool per server instance (and across hot reloads in development).
const globalForDb = globalThis as unknown as { techHouseDb?: Database };

export function getDb(): Database {
  if (!globalForDb.techHouseDb) {
    globalForDb.techHouseDb = createDb(requireDatabaseUrl()).db;
  }
  return globalForDb.techHouseDb;
}
