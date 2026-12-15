import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { SEED_CATEGORIES } from "../lib/taxonomy/categories";
import { SEED_DAWS, SEED_PLUGINS } from "../lib/taxonomy/controlled-values";
import { categories, daws, plugins } from "./schema";

// Accepts any Drizzle Postgres database (postgres-js in scripts, PGlite in tests).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyPgDatabase = PgDatabase<PgQueryResultHKT, any>;

export interface SeedResult {
  categories: number;
  daws: number;
  plugins: number;
}

/**
 * Inserts the initial taxonomy. Idempotent: rows are matched by slug, and
 * existing rows are left untouched so editor changes made in the admin area
 * are never overwritten by a re-run.
 *
 * Seeds taxonomy only. It never creates videos, channels or chapters.
 */
export async function seedTaxonomy(db: AnyPgDatabase): Promise<SeedResult> {
  const insertedCategories = await db
    .insert(categories)
    .values(
      SEED_CATEGORIES.map((c) => ({
        name: c.name,
        slug: c.slug,
        description: c.description,
        groupKey: c.group,
        sortOrder: c.sortOrder,
      })),
    )
    .onConflictDoNothing({ target: categories.slug })
    .returning({ id: categories.id });

  const insertedDaws = await db
    .insert(daws)
    .values(SEED_DAWS.map((d) => ({ ...d })))
    .onConflictDoNothing({ target: daws.slug })
    .returning({ id: daws.id });

  const insertedPlugins = await db
    .insert(plugins)
    .values(SEED_PLUGINS.map((p) => ({ ...p })))
    .onConflictDoNothing({ target: plugins.slug })
    .returning({ id: plugins.id });

  return {
    categories: insertedCategories.length,
    daws: insertedDaws.length,
    plugins: insertedPlugins.length,
  };
}

