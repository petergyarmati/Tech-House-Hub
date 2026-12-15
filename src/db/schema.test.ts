/**
 * Runs the real SQL migrations against an in-process Postgres (PGlite) and
 * checks the database-level guarantees the application relies on.
 */
import { PGlite } from "@electric-sql/pglite";
import { asc, count, eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SEED_CATEGORIES } from "../lib/taxonomy/categories";
import * as schema from "./schema";
import { seedTaxonomy } from "./seed-taxonomy";

let client: PGlite;
let db: PgliteDatabase<typeof schema>;

beforeAll(async () => {
  client = new PGlite();
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
});

afterAll(async () => {
  await client?.close();
});

async function createChannel() {
  const [channel] = await db
    .insert(schema.channels)
    .values({ name: "Test Channel", channelUrl: "https://www.youtube.com/@test" })
    .returning();
  return channel!;
}

async function createVideo(youtubeVideoId: string, durationSeconds: number | null = 600) {
  const channel = await createChannel();
  const [video] = await db
    .insert(schema.videos)
    .values({
      youtubeVideoId,
      title: "Test video",
      url: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
      channelId: channel.id,
      durationSeconds,
    })
    .returning();
  return video!;
}

describe("taxonomy seed", () => {
  it("inserts categories, DAWs and plugins, and is idempotent", async () => {
    const first = await seedTaxonomy(db);
    expect(first).toEqual({ categories: 10, daws: 5, plugins: 7 });

    const second = await seedTaxonomy(db);
    expect(second).toEqual({ categories: 0, daws: 0, plugins: 0 });

    const [{ value }] = await db.select({ value: count() }).from(schema.categories);
    expect(value).toBe(10);
  });

  it("does not overwrite editor changes on re-run", async () => {
    await db
      .update(schema.categories)
      .set({ description: "Edited by an editor" })
      .where(eq(schema.categories.slug, "kick-and-bass"));
    await seedTaxonomy(db);
    const [row] = await db
      .select()
      .from(schema.categories)
      .where(eq(schema.categories.slug, "kick-and-bass"));
    expect(row!.description).toBe("Edited by an editor");
  });

  it("returns categories in editorial order", async () => {
    const rows = await db
      .select({ slug: schema.categories.slug })
      .from(schema.categories)
      .orderBy(asc(schema.categories.sortOrder));
    expect(rows.map((r) => r.slug)).toEqual(SEED_CATEGORIES.map((c) => c.slug));
  });

  it("creates no videos, channels or chapters", async () => {
    const fresh = new PGlite();
    const freshDb = drizzle(fresh, { schema });
    await migrate(freshDb, { migrationsFolder: "./drizzle" });
    await seedTaxonomy(freshDb);
    for (const table of [schema.videos, schema.channels, schema.chapters, schema.tags]) {
      const [{ value }] = await freshDb.select({ value: count() }).from(table);
      expect(value).toBe(0);
    }
    await fresh.close();
  });
});

describe("database constraints", () => {
  it("rejects duplicate and malformed YouTube video IDs", async () => {
    await createVideo("AAAAAAAAAA1");
    await expect(createVideo("AAAAAAAAAA1")).rejects.toThrow();
    await expect(createVideo("too-short")).rejects.toThrow();
  });

  it("rejects negative durations", async () => {
    await expect(createVideo("AAAAAAAAAA2", -1)).rejects.toThrow();
  });

  it("enforces chapter time rules", async () => {
    const video = await createVideo("AAAAAAAAAA3");
    await db.insert(schema.chapters).values({ videoId: video.id, title: "ok", startSeconds: 0, endSeconds: 10 });
    await expect(
      db.insert(schema.chapters).values({ videoId: video.id, title: "neg", startSeconds: -5 }),
    ).rejects.toThrow();
    await expect(
      db
        .insert(schema.chapters)
        .values({ videoId: video.id, title: "backwards", startSeconds: 30, endSeconds: 20 }),
    ).rejects.toThrow();
  });

  it("supports multiple categories per video and cascades deletes", async () => {
    const video = await createVideo("AAAAAAAAAA4");
    const cats = await db.select().from(schema.categories).limit(2);
    await db
      .insert(schema.videoCategories)
      .values(cats.map((c, i) => ({ videoId: video.id, categoryId: c.id, isPrimary: i === 0 })));
    await db.insert(schema.chapters).values({ videoId: video.id, title: "c", startSeconds: 5 });

    await db.delete(schema.videos).where(eq(schema.videos.id, video.id));

    const [{ value: links }] = await db
      .select({ value: count() })
      .from(schema.videoCategories)
      .where(eq(schema.videoCategories.videoId, video.id));
    const [{ value: chapterCount }] = await db
      .select({ value: count() })
      .from(schema.chapters)
      .where(eq(schema.chapters.videoId, video.id));
    expect(links).toBe(0);
    expect(chapterCount).toBe(0);
  });

  it("prevents deleting a channel that still has videos", async () => {
    const video = await createVideo("AAAAAAAAAA5");
    await expect(
      db.delete(schema.channels).where(eq(schema.channels.id, video.channelId)),
    ).rejects.toThrow();
  });

  it("defaults new videos to draft", async () => {
    const video = await createVideo("AAAAAAAAAA6");
    expect(video.status).toBe("draft");
    expect(video.embedAllowed).toBe(true);
  });
});
