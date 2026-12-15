/**
 * Catalogue query tests against real migrations in PGlite.
 * All records below are placeholder fixtures, not real videos or creators.
 */
import { PGlite } from "@electric-sql/pglite";
import { eq, inArray } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { seedTaxonomy } from "@/db/seed-taxonomy";
import { parseBrowseFilters, type RawSearchParams } from "@/lib/search/filters";
import {
  getRelatedVideos,
  getVideoDetail,
  listCategories,
  listFeaturedVideos,
  listRecentVideos,
  searchVideos,
} from "./queries";

let client: PGlite;
let db: PgliteDatabase<typeof schema>;
const ids: Record<string, string> = {};

interface Fixture {
  key: string;
  youtubeVideoId: string;
  title: string;
  channel: "a" | "b";
  status?: (typeof schema.videos.$inferInsert)["status"];
  summary?: string;
  durationSeconds?: number | null;
  difficulty?: "beginner" | "intermediate" | "advanced";
  language?: string;
  isFeatured?: boolean;
  createdAt: string;
  categories?: string[];
  tags?: string[];
  daws?: string[];
  plugins?: string[];
  chapters?: { title: string; startSeconds: number }[];
  resources?: ("presets" | "project_file")[];
}

const FIXTURES: Fixture[] = [
  {
    key: "bass",
    youtubeVideoId: "FIXTURE0001",
    title: "Placeholder: rolling bassline walkthrough",
    channel: "a",
    summary: "Fixture summary about offbeat bass movement.",
    durationSeconds: 12 * 60,
    difficulty: "intermediate",
    language: "en",
    isFeatured: true,
    createdAt: "2026-01-05T00:00:00Z",
    categories: ["rolling-basslines", "kick-and-bass"],
    tags: ["offbeat-bass", "sidechain"],
    daws: ["fl-studio"],
    plugins: ["serum"],
    chapters: [
      { title: "Sidechain setup", startSeconds: 300 },
      { title: "Intro", startSeconds: 0 },
    ],
    resources: ["presets"],
  },
  {
    key: "fm",
    youtubeVideoId: "FIXTURE0002",
    title: "Placeholder: metallic percussion design",
    channel: "b",
    summary: "Fixture summary.",
    durationSeconds: 40 * 60,
    difficulty: "advanced",
    language: "hu",
    createdAt: "2026-01-04T00:00:00Z",
    categories: ["fm-percussion", "clicks-and-metallic-sounds"],
    tags: ["metallic-hits"],
    daws: ["ableton-live"],
    plugins: ["operator"],
    chapters: [{ title: "Ratio choices for bass-like tones", startSeconds: 60 }],
  },
  {
    key: "groove",
    youtubeVideoId: "FIXTURE0003",
    title: "Placeholder: swing and groove basics",
    channel: "a",
    durationSeconds: 4 * 60,
    difficulty: "beginner",
    language: "en",
    createdAt: "2026-01-03T00:00:00Z",
    categories: ["groove-and-swing"],
    tags: ["sidechain"],
    daws: ["fl-studio", "ableton-live"],
    resources: ["project_file"],
  },
  {
    key: "unknownDuration",
    youtubeVideoId: "FIXTURE0004",
    title: "Placeholder: arrangement overview",
    channel: "b",
    durationSeconds: null,
    createdAt: "2026-01-02T00:00:00Z",
    categories: ["tech-house-arrangement", "rolling-basslines"],
  },
  {
    key: "draft",
    youtubeVideoId: "FIXTURE0005",
    title: "Placeholder: draft rolling bassline",
    channel: "a",
    status: "draft",
    createdAt: "2026-01-06T00:00:00Z",
    categories: ["rolling-basslines"],
    tags: ["offbeat-bass"],
  },
  {
    key: "unavailable",
    youtubeVideoId: "FIXTURE0006",
    title: "Placeholder: removed bass video",
    channel: "b",
    status: "unavailable",
    createdAt: "2026-01-01T00:00:00Z",
    categories: ["rolling-basslines"],
  },
];

async function idsBySlug(table: typeof schema.daws | typeof schema.plugins | typeof schema.categories | typeof schema.tags, slugs: string[]) {
  if (slugs.length === 0) return [];
  const rows = await db.select({ id: table.id }).from(table).where(inArray(table.slug, slugs));
  expect(rows).toHaveLength(slugs.length);
  return rows.map((r) => r.id);
}

beforeAll(async () => {
  client = new PGlite();
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seedTaxonomy(db);

  await db.insert(schema.tags).values([
    { name: "Offbeat bass", slug: "offbeat-bass" },
    { name: "Sidechain", slug: "sidechain" },
    { name: "Metallic hits", slug: "metallic-hits" },
  ]);
  const [a, b] = await db
    .insert(schema.channels)
    .values([
      { name: "Fixture Channel Alpha", channelUrl: "https://www.youtube.com/@fixture-alpha" },
      { name: "Fixture Channel Beta", channelUrl: "https://www.youtube.com/@fixture-beta" },
    ])
    .returning();

  for (const f of FIXTURES) {
    const [video] = await db
      .insert(schema.videos)
      .values({
        youtubeVideoId: f.youtubeVideoId,
        title: f.title,
        url: `https://www.youtube.com/watch?v=${f.youtubeVideoId}`,
        channelId: f.channel === "a" ? a!.id : b!.id,
        editorialSummary: f.summary ?? null,
        durationSeconds: f.durationSeconds ?? null,
        difficulty: f.difficulty ?? null,
        language: f.language ?? null,
        status: f.status ?? "published",
        isFeatured: f.isFeatured ?? false,
        createdAt: new Date(f.createdAt),
      })
      .returning();
    ids[f.key] = video!.id;

    // The first listed category is the primary one.
    for (const [i, slug] of (f.categories ?? []).entries()) {
      const [categoryId] = await idsBySlug(schema.categories, [slug]);
      await db
        .insert(schema.videoCategories)
        .values({ videoId: video!.id, categoryId: categoryId!, isPrimary: i === 0 });
    }
    for (const tagId of await idsBySlug(schema.tags, f.tags ?? [])) {
      await db.insert(schema.videoTags).values({ videoId: video!.id, tagId });
    }
    for (const dawId of await idsBySlug(schema.daws, f.daws ?? [])) {
      await db.insert(schema.videoDaws).values({ videoId: video!.id, dawId });
    }
    for (const pluginId of await idsBySlug(schema.plugins, f.plugins ?? [])) {
      await db.insert(schema.videoPlugins).values({ videoId: video!.id, pluginId });
    }
    for (const [i, chapter] of (f.chapters ?? []).entries()) {
      await db.insert(schema.chapters).values({ videoId: video!.id, sortOrder: i, ...chapter });
    }
    for (const type of f.resources ?? []) {
      await db.insert(schema.videoResources).values({ videoId: video!.id, type });
    }
  }
});

afterAll(async () => {
  await client?.close();
});

async function search(params: RawSearchParams, category: string | null = null, pageSize?: number) {
  return searchVideos(db, parseBrowseFilters(params, { category }), pageSize);
}

const keysOf = (items: { youtubeVideoId: string }[]) =>
  items.map((i) => FIXTURES.find((f) => f.youtubeVideoId === i.youtubeVideoId)!.key);

describe("searchVideos", () => {
  it("lists only published videos, most recent first", async () => {
    const result = await search({});
    expect(keysOf(result.items)).toEqual(["bass", "fm", "groove", "unknownDuration"]);
    expect(result.total).toBe(4);
  });

  it("filters by category from the path", async () => {
    const result = await search({}, "rolling-basslines");
    expect(keysOf(result.items)).toEqual(["bass", "unknownDuration"]);
  });

  it("ORs values within a filter and ANDs across filters", async () => {
    expect(keysOf((await search({ daw: ["fl-studio", "ableton-live"] })).items)).toEqual([
      "bass",
      "fm",
      "groove",
    ]);
    expect(keysOf((await search({ daw: "fl-studio", difficulty: "beginner" })).items)).toEqual([
      "groove",
    ]);
    expect((await search({ daw: "fl-studio", lang: "hu" })).total).toBe(0);
  });

  it("filters by plugin, tag, video language and resources", async () => {
    expect(keysOf((await search({ plugin: "operator" })).items)).toEqual(["fm"]);
    expect(keysOf((await search({ tag: "sidechain" })).items)).toEqual(["bass", "groove"]);
    expect(keysOf((await search({ lang: "hu" })).items)).toEqual(["fm"]);
    expect(keysOf((await search({ resource: ["presets", "project_file"] })).items)).toEqual([
      "bass",
      "groove",
    ]);
  });

  it("filters by duration buckets and excludes unknown durations", async () => {
    expect(keysOf((await search({ duration: "under-5" })).items)).toEqual(["groove"]);
    expect(keysOf((await search({ duration: ["5-15", "30-plus"] })).items)).toEqual(["bass", "fm"]);
  });

  it.each([
    ["walkthrough", ["bass"]], // title
    ["WALKTHR", ["bass"]], // case-insensitive prefix
    ["offbeat", ["bass"]], // tag + summary
    ["fixture channel beta", ["fm", "unknownDuration"]], // creator
    ["FM Percussion", ["fm"]], // category name
    ["serum", ["bass"]], // plugin
    ["ableton", ["fm", "groove"]], // DAW
    ["ratio choices", ["fm"]], // chapter title
    ["swing, groove!", ["groove"]], // punctuation
    ["basslines", ["bass", "unknownDuration"]], // stemming: category "Rolling Basslines" + title "bassline"
  ])("searches %s", async (q, expected) => {
    const result = await search({ q, sort: "title" });
    expect(keysOf(result.items).sort()).toEqual([...expected].sort());
  });

  it("ranks title matches above chapter-only matches", async () => {
    // "bass" is in fixture "bass"'s title; fixture "fm" only mentions it in a chapter.
    const result = await search({ q: "bass" });
    expect(result.items[0]!.youtubeVideoId).toBe("FIXTURE0001");
    expect(keysOf(result.items)).toContain("fm");
  });

  it("never returns unpublished videos from search", async () => {
    const result = await search({ q: "placeholder" });
    expect(keysOf(result.items)).not.toContain("draft");
    expect(keysOf(result.items)).not.toContain("unavailable");
  });

  it("returns no results for queries without searchable characters", async () => {
    expect((await search({ q: "&&&" })).total).toBe(0);
  });

  it("sorts by duration with unknown durations last", async () => {
    expect(keysOf((await search({ sort: "duration-asc" })).items)).toEqual([
      "groove",
      "bass",
      "fm",
      "unknownDuration",
    ]);
    expect(keysOf((await search({ sort: "duration-desc" })).items)[0]).toBe("fm");
  });

  it("paginates with a stable total", async () => {
    const page2 = await search({ page: "2" }, null, 3);
    expect(page2).toMatchObject({ total: 4, page: 2, pageCount: 2 });
    expect(keysOf(page2.items)).toEqual(["unknownDuration"]);
    expect((await search({ page: "9" }, null, 3)).items).toEqual([]);
  });

  it("hydrates card data without inventing missing metadata", async () => {
    const [bass] = (await search({ q: "walkthrough" })).items;
    expect(bass).toMatchObject({
      channelName: "Fixture Channel Alpha",
      durationSeconds: 720,
      difficulty: "intermediate",
      primaryCategory: { name: "Rolling Basslines", slug: "rolling-basslines" },
      tags: [
        { name: "Offbeat bass", slug: "offbeat-bass" },
        { name: "Sidechain", slug: "sidechain" },
      ],
      daws: ["FL Studio"],
      plugins: ["Serum"],
      thumbnailUrl: "https://i.ytimg.com/vi/FIXTURE0001/hqdefault.jpg",
    });
    const [unknown] = (await search({ q: "arrangement overview" })).items;
    expect(unknown).toMatchObject({ durationSeconds: null, difficulty: null, tags: [], daws: [] });
  });
});

describe("listing queries", () => {
  it("lists recent and featured published videos", async () => {
    expect(keysOf(await listRecentVideos(db, 2))).toEqual(["bass", "fm"]);
    expect(keysOf(await listFeaturedVideos(db))).toEqual(["bass"]);
  });

  it("counts only published videos per category", async () => {
    const categories = await listCategories(db);
    expect(categories).toHaveLength(10);
    expect(categories.find((c) => c.slug === "rolling-basslines")!.videoCount).toBe(2);
    expect(categories.find((c) => c.slug === "mixing-and-mastering")!.videoCount).toBe(0);
  });

  it("hides inactive categories", async () => {
    await db
      .update(schema.categories)
      .set({ isActive: false })
      .where(eq(schema.categories.slug, "mixing-and-mastering"));
    expect((await listCategories(db)).map((c) => c.slug)).not.toContain("mixing-and-mastering");
    await db
      .update(schema.categories)
      .set({ isActive: true })
      .where(eq(schema.categories.slug, "mixing-and-mastering"));
  });
});

describe("getVideoDetail", () => {
  it("returns full metadata with chapters in editorial order", async () => {
    const detail = await getVideoDetail(db, "FIXTURE0001");
    expect(detail).toMatchObject({
      title: "Placeholder: rolling bassline walkthrough",
      channel: { name: "Fixture Channel Alpha" },
      categories: [
        { slug: "rolling-basslines" },
        { slug: "kick-and-bass" },
      ],
      chapters: [
        { title: "Sidechain setup", startSeconds: 300 },
        { title: "Intro", startSeconds: 0 },
      ],
      resources: [{ type: "presets", url: null, label: null }],
      embedAllowed: true,
    });
  });

  it("resolves unavailable videos so the source link survives, but not drafts", async () => {
    expect((await getVideoDetail(db, "FIXTURE0006"))?.status).toBe("unavailable");
    expect(await getVideoDetail(db, "FIXTURE0005")).toBeNull();
    expect(await getVideoDetail(db, "NOSUCHVIDEO")).toBeNull();
  });
});

describe("getRelatedVideos", () => {
  it("scores shared tags above shared categories and excludes the video itself", async () => {
    // bass shares tag "sidechain" with groove (score 2) and category "rolling-basslines" with unknownDuration (1).
    const related = await getRelatedVideos(db, ids.bass!);
    expect(keysOf(related)).toEqual(["groove", "unknownDuration"]);
  });

  it("never suggests unpublished videos", async () => {
    const related = await getRelatedVideos(db, ids.unknownDuration!);
    expect(keysOf(related)).toEqual(["bass"]);
  });

  it("returns nothing when no taxonomy is shared", async () => {
    expect(await getRelatedVideos(db, ids.fm!)).toEqual([]);
  });
});
