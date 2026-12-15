/**
 * LOCAL DEVELOPMENT ONLY: inserts clearly labelled placeholder records so the
 * discovery UI can be exercised before the admin area exists.
 *
 *   npm run db:sample           insert sample records
 *   npm run db:sample -- --remove   delete them again
 *
 * These are not real tutorials. Titles start with "[Sample]", the channel is a
 * placeholder, and the YouTube IDs do not point at real videos (the player will
 * show YouTube's "video unavailable" message). Refuses to run unless the
 * database host is localhost.
 */
import { config } from "dotenv";
import { eq, inArray, like } from "drizzle-orm";
import { createDb, requireDatabaseUrl } from "./client";
import * as s from "./schema";
import { seedTaxonomy } from "./seed-taxonomy";

config({ path: [".env.local", ".env"], quiet: true });

const SAMPLE_CHANNEL_URL = "https://www.youtube.com/@sample-placeholder-channel";

interface Sample {
  id: string;
  title: string;
  summary: string;
  duration: number | null;
  difficulty: "beginner" | "intermediate" | "advanced" | null;
  type: (typeof s.videoTypeEnum.enumValues)[number] | null;
  language: "en" | "hu" | null;
  categories: string[];
  tags: string[];
  daws: string[];
  plugins: string[];
  chapters: [string, number][];
  featured?: boolean;
}

const SAMPLES: Sample[] = [
  {
    id: "SAMPLE00001",
    title: "[Sample] Rolling bassline from scratch",
    summary: "Placeholder record for UI development. Not a real tutorial.",
    duration: 14 * 60 + 30,
    difficulty: "intermediate",
    type: "tutorial",
    language: "en",
    categories: ["rolling-basslines", "kick-and-bass"],
    tags: ["offbeat-bass", "sidechain"],
    daws: ["fl-studio"],
    plugins: ["serum"],
    chapters: [["Intro", 0], ["Pattern", 95], ["Sound design", 265], ["Sidechain", 610]],
    featured: true,
  },
  {
    id: "SAMPLE00002",
    title: "[Sample] Metallic FM percussion",
    summary: "Placeholder record for UI development. Not a real tutorial.",
    duration: 22 * 60,
    difficulty: "advanced",
    type: "technique",
    language: "en",
    categories: ["fm-percussion", "clicks-and-metallic-sounds"],
    tags: ["metallic-hits"],
    daws: ["ableton-live"],
    plugins: ["operator"],
    chapters: [["Ratios", 45], ["Envelopes", 400]],
  },
  {
    id: "SAMPLE00003",
    title: "[Sample] Swing without losing tightness",
    summary: "Placeholder record for UI development. Not a real tutorial.",
    duration: 4 * 60 + 50,
    difficulty: "beginner",
    type: "workflow",
    language: "hu",
    categories: ["groove-and-swing", "minimal-percussion"],
    tags: ["sidechain"],
    daws: ["fl-studio", "ableton-live"],
    plugins: ["stock-plugins"],
    chapters: [],
  },
  {
    id: "SAMPLE00004",
    title: "[Sample] Arrangement overview with unknown metadata",
    summary: "Placeholder record with most metadata left unknown on purpose.",
    duration: null,
    difficulty: null,
    type: null,
    language: null,
    categories: ["tech-house-arrangement"],
    tags: [],
    daws: [],
    plugins: [],
    chapters: [],
  },
];

const SAMPLE_TAGS = [
  { name: "Offbeat bass", slug: "offbeat-bass" },
  { name: "Sidechain", slug: "sidechain" },
  { name: "Metallic hits", slug: "metallic-hits" },
];

function assertLocal(url: string) {
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error(`Refusing to touch sample data on non-local database host "${host}".`);
  }
}

async function idOf(
  db: ReturnType<typeof createDb>["db"],
  table: typeof s.categories | typeof s.tags | typeof s.daws | typeof s.plugins,
  slug: string,
) {
  const [row] = await db.select({ id: table.id }).from(table).where(eq(table.slug, slug));
  if (!row) throw new Error(`Missing taxonomy slug "${slug}". Run npm run db:seed first.`);
  return row.id;
}

async function main() {
  const url = requireDatabaseUrl();
  assertLocal(url);
  const { db, sql } = createDb(url, { max: 1 });
  const remove = process.argv.includes("--remove");

  try {
    await db.delete(s.videos).where(like(s.videos.youtubeVideoId, "SAMPLE%"));
    await db.delete(s.channels).where(eq(s.channels.channelUrl, SAMPLE_CHANNEL_URL));
    await db.delete(s.tags).where(inArray(s.tags.slug, SAMPLE_TAGS.map((t) => t.slug)));
    if (remove) {
      console.log("Sample data removed.");
      return;
    }

    await seedTaxonomy(db);
    await db.insert(s.tags).values(SAMPLE_TAGS);
    const [channel] = await db
      .insert(s.channels)
      .values({ name: "Sample Channel (placeholder)", channelUrl: SAMPLE_CHANNEL_URL })
      .returning();

    for (const [i, sample] of SAMPLES.entries()) {
      const [video] = await db
        .insert(s.videos)
        .values({
          youtubeVideoId: sample.id,
          title: sample.title,
          url: `https://www.youtube.com/watch?v=${sample.id}`,
          channelId: channel!.id,
          editorialSummary: sample.summary,
          durationSeconds: sample.duration,
          difficulty: sample.difficulty,
          videoType: sample.type,
          language: sample.language,
          status: "published",
          isFeatured: sample.featured ?? false,
          createdAt: new Date(Date.now() - i * 86_400_000),
        })
        .returning();
      const videoId = video!.id;
      for (const [j, slug] of sample.categories.entries()) {
        await db
          .insert(s.videoCategories)
          .values({ videoId, categoryId: await idOf(db, s.categories, slug), isPrimary: j === 0 });
      }
      for (const slug of sample.tags) {
        await db.insert(s.videoTags).values({ videoId, tagId: await idOf(db, s.tags, slug) });
      }
      for (const slug of sample.daws) {
        await db.insert(s.videoDaws).values({ videoId, dawId: await idOf(db, s.daws, slug) });
      }
      for (const slug of sample.plugins) {
        await db.insert(s.videoPlugins).values({ videoId, pluginId: await idOf(db, s.plugins, slug) });
      }
      for (const [j, [title, startSeconds]] of sample.chapters.entries()) {
        await db.insert(s.chapters).values({ videoId, title, startSeconds, sortOrder: j });
      }
    }
    console.log(`Inserted ${SAMPLES.length} sample videos. Remove with: npm run db:sample -- --remove`);
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
