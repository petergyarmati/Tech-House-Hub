/**
 * Seeds the initial taxonomy (categories, DAWs, plugins).
 * Usage: npm run db:seed   (reads DATABASE_URL from .env.local or .env)
 */
import { config } from "dotenv";
import { createDb, requireDatabaseUrl } from "./client";
import { seedTaxonomy } from "./seed-taxonomy";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const { db, sql } = createDb(requireDatabaseUrl(), { max: 1 });
  try {
    const result = await seedTaxonomy(db);
    console.log(
      `Seed complete. Inserted ${result.categories} categories, ${result.daws} DAWs, ${result.plugins} plugins (existing rows left unchanged).`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
