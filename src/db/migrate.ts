/**
 * Applies pending SQL migrations from ./drizzle.
 * Usage: npm run db:migrate   (reads DATABASE_URL from .env.local or .env)
 */
import { config } from "dotenv";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb, requireDatabaseUrl } from "./client";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const { db, sql } = createDb(requireDatabaseUrl(), { max: 1 });
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("Migrations applied.");
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
