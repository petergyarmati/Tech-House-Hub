/**
 * Editorial write-side for videos. Every function takes the database so it can be
 * tested on PGlite. Callers (server actions) must check editor rights first.
 */
import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import {
  categories,
  channels,
  chapters,
  daws,
  plugins,
  tags,
  videoCategories,
  videoDaws,
  videoPlugins,
  videoResources,
  videos,
  videoTags,
} from "@/db/schema";
import type { AnyPgDatabase } from "@/db/types";
import { slugify } from "@/lib/slug";
import { VIDEO_STATUSES, type VideoStatus } from "@/lib/taxonomy/controlled-values";
import type { ValidatedVideo } from "@/lib/validation/video";
import { AdminInputError, NotFoundError } from "./errors";

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export interface AdminVideoRow {
  id: string;
  youtubeVideoId: string;
  title: string;
  channelName: string;
  status: VideoStatus;
  isFeatured: boolean;
  updatedAt: Date;
  lastReviewedAt: Date | null;
  chapterCount: number;
  categoryCount: number;
}

export const ADMIN_LIST_LIMIT = 500;

export async function listAdminVideos(
  db: AnyPgDatabase,
  options: { status?: VideoStatus | null; q?: string } = {},
): Promise<AdminVideoRow[]> {
  const conditions = [];
  if (options.status) conditions.push(eq(videos.status, options.status));
  const q = options.q?.trim();
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(
      or(
        ilike(videos.title, pattern),
        ilike(channels.name, pattern),
        eq(videos.youtubeVideoId, q),
      )!,
    );
  }

  return db
    .select({
      id: videos.id,
      youtubeVideoId: videos.youtubeVideoId,
      title: videos.title,
      channelName: channels.name,
      status: videos.status,
      isFeatured: videos.isFeatured,
      updatedAt: videos.updatedAt,
      lastReviewedAt: videos.lastReviewedAt,
      chapterCount: sql<number>`(select count(*) from chapters c where c.video_id = ${videos.id})`.mapWith(Number),
      categoryCount: sql<number>`(select count(*) from video_categories vc where vc.video_id = ${videos.id})`.mapWith(Number),
    })
    .from(videos)
    .innerJoin(channels, eq(channels.id, videos.channelId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(videos.updatedAt), asc(videos.id))
    .limit(ADMIN_LIST_LIMIT);
}

export async function countVideosByStatus(db: AnyPgDatabase): Promise<Record<VideoStatus, number>> {
  const rows = await db
    .select({ status: videos.status, n: count() })
    .from(videos)
    .groupBy(videos.status);
  const counts = Object.fromEntries(VIDEO_STATUSES.map((s) => [s, 0])) as Record<VideoStatus, number>;
  for (const row of rows) counts[row.status] = row.n;
  return counts;
}

/** Everything the edit form needs, as stored. */
export interface VideoForEdit {
  id: string;
  youtubeVideoId: string;
  title: string;
  channelId: string;
  thumbnailUrl: string | null;
  editorialSummary: string | null;
  durationSeconds: number | null;
  publishedAt: string | null;
  language: string | null;
  difficulty: string | null;
  videoType: string | null;
  status: VideoStatus;
  embedAllowed: boolean;
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastReviewedAt: Date | null;
  categoryIds: string[];
  primaryCategoryId: string | null;
  tagIds: string[];
  dawIds: string[];
  pluginIds: string[];
  chapters: { title: string; startSeconds: number; endSeconds: number | null; description: string | null }[];
  resources: { type: string; url: string | null; label: string | null }[];
}

export async function getVideoForEdit(db: AnyPgDatabase, id: string): Promise<VideoForEdit | null> {
  const [video] = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  if (!video) return null;

  const [categoryRows, tagRows, dawRows, pluginRows, chapterRows, resourceRows] = await Promise.all([
    db
      .select({ id: videoCategories.categoryId, isPrimary: videoCategories.isPrimary })
      .from(videoCategories)
      .innerJoin(categories, eq(categories.id, videoCategories.categoryId))
      .where(eq(videoCategories.videoId, id))
      .orderBy(desc(videoCategories.isPrimary), asc(categories.sortOrder)),
    db.select({ id: videoTags.tagId }).from(videoTags).where(eq(videoTags.videoId, id)),
    db.select({ id: videoDaws.dawId }).from(videoDaws).where(eq(videoDaws.videoId, id)),
    db.select({ id: videoPlugins.pluginId }).from(videoPlugins).where(eq(videoPlugins.videoId, id)),
    db
      .select({
        title: chapters.title,
        startSeconds: chapters.startSeconds,
        endSeconds: chapters.endSeconds,
        description: chapters.description,
      })
      .from(chapters)
      .where(eq(chapters.videoId, id))
      .orderBy(asc(chapters.sortOrder), asc(chapters.startSeconds)),
    db
      .select({ type: videoResources.type, url: videoResources.url, label: videoResources.label })
      .from(videoResources)
      .where(eq(videoResources.videoId, id))
      .orderBy(asc(videoResources.createdAt)),
  ]);

  return {
    id: video.id,
    youtubeVideoId: video.youtubeVideoId,
    title: video.title,
    channelId: video.channelId,
    thumbnailUrl: video.thumbnailUrl,
    editorialSummary: video.editorialSummary,
    durationSeconds: video.durationSeconds,
    publishedAt: video.publishedAt,
    language: video.language,
    difficulty: video.difficulty,
    videoType: video.videoType,
    status: video.status,
    embedAllowed: video.embedAllowed,
    isFeatured: video.isFeatured,
    createdAt: video.createdAt,
    updatedAt: video.updatedAt,
    lastReviewedAt: video.lastReviewedAt,
    categoryIds: categoryRows.map((r) => r.id),
    primaryCategoryId: categoryRows.find((r) => r.isPrimary)?.id ?? categoryRows[0]?.id ?? null,
    tagIds: tagRows.map((r) => r.id),
    dawIds: dawRows.map((r) => r.id),
    pluginIds: pluginRows.map((r) => r.id),
    chapters: chapterRows,
    resources: resourceRows,
  };
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

async function assertAllExist(
  tx: AnyPgDatabase,
  table: typeof categories | typeof tags | typeof daws | typeof plugins,
  ids: string[],
  field: string,
) {
  if (ids.length === 0) return;
  const [{ n }] = await tx.select({ n: count() }).from(table).where(inArray(table.id, ids));
  if (n !== ids.length) {
    throw new AdminInputError({ [field]: "Some selected items no longer exist. Reload and try again." });
  }
}

/** Creates or updates a video with all its taxonomy, chapters and resources. Returns its id. */
export async function saveVideo(
  db: AnyPgDatabase,
  input: ValidatedVideo,
  videoId?: string,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [channel] = await tx
      .select({ id: channels.id })
      .from(channels)
      .where(eq(channels.id, input.channelId));
    if (!channel) throw new AdminInputError({ channelId: "Select an existing channel" });

    const [duplicate] = await tx
      .select({ id: videos.id, title: videos.title })
      .from(videos)
      .where(
        and(
          eq(videos.youtubeVideoId, input.youtubeVideoId),
          videoId ? ne(videos.id, videoId) : undefined,
        ),
      );
    if (duplicate) {
      throw new AdminInputError({ youtube: `This video is already in the library as “${duplicate.title}”.` });
    }

    await assertAllExist(tx, categories, input.categoryIds, "categoryIds");
    await assertAllExist(tx, tags, input.tagIds, "tagIds");
    await assertAllExist(tx, daws, input.dawIds, "dawIds");
    await assertAllExist(tx, plugins, input.pluginIds, "pluginIds");

    // New tags are matched by slug, so "Sidechain" and "sidechain" are the same tag.
    const newTags = [...new Map(input.newTagNames.map((n) => [slugify(n), n])).entries()];
    let tagIds = input.tagIds;
    if (newTags.length) {
      await tx
        .insert(tags)
        .values(newTags.map(([slug, name]) => ({ slug, name })))
        .onConflictDoNothing({ target: tags.slug });
      const rows = await tx
        .select({ id: tags.id })
        .from(tags)
        .where(inArray(tags.slug, newTags.map(([slug]) => slug)));
      tagIds = [...new Set([...tagIds, ...rows.map((r) => r.id)])];
    }

    const values = {
      youtubeVideoId: input.youtubeVideoId,
      url: input.url,
      title: input.title,
      channelId: input.channelId,
      thumbnailUrl: input.thumbnailUrl,
      editorialSummary: input.editorialSummary,
      durationSeconds: input.durationSeconds,
      publishedAt: input.publishedAt,
      language: input.language,
      difficulty: input.difficulty,
      videoType: input.videoType,
      status: input.status,
      embedAllowed: input.embedAllowed,
      isFeatured: input.isFeatured,
    };

    let id: string;
    if (videoId) {
      const updated = await tx
        .update(videos)
        .set(values)
        .where(eq(videos.id, videoId))
        .returning({ id: videos.id });
      if (updated.length === 0) throw new NotFoundError("Video");
      id = videoId;
      await Promise.all([
        tx.delete(videoCategories).where(eq(videoCategories.videoId, id)),
        tx.delete(videoTags).where(eq(videoTags.videoId, id)),
        tx.delete(videoDaws).where(eq(videoDaws.videoId, id)),
        tx.delete(videoPlugins).where(eq(videoPlugins.videoId, id)),
        tx.delete(chapters).where(eq(chapters.videoId, id)),
        tx.delete(videoResources).where(eq(videoResources.videoId, id)),
      ]);
    } else {
      const [created] = await tx.insert(videos).values(values).returning({ id: videos.id });
      id = created!.id;
    }

    const primary = input.primaryCategoryId ?? input.categoryIds[0] ?? null;
    if (input.categoryIds.length) {
      await tx.insert(videoCategories).values(
        input.categoryIds.map((categoryId) => ({ videoId: id, categoryId, isPrimary: categoryId === primary })),
      );
    }
    if (tagIds.length) await tx.insert(videoTags).values(tagIds.map((tagId) => ({ videoId: id, tagId })));
    if (input.dawIds.length) {
      await tx.insert(videoDaws).values(input.dawIds.map((dawId) => ({ videoId: id, dawId })));
    }
    if (input.pluginIds.length) {
      await tx.insert(videoPlugins).values(input.pluginIds.map((pluginId) => ({ videoId: id, pluginId })));
    }
    if (input.chapters.length) {
      await tx
        .insert(chapters)
        .values(input.chapters.map((c, sortOrder) => ({ ...c, videoId: id, sortOrder })));
    }
    if (input.resources.length) {
      await tx.insert(videoResources).values(input.resources.map((r) => ({ ...r, videoId: id })));
    }
    return id;
  });
}

export async function setVideoStatus(db: AnyPgDatabase, id: string, status: VideoStatus) {
  if (status === "published") {
    const [{ n }] = await db
      .select({ n: count() })
      .from(videoCategories)
      .where(eq(videoCategories.videoId, id));
    if (n === 0) throw new AdminInputError({ status: "Add at least one category before publishing." });
  }
  const updated = await db
    .update(videos)
    .set({ status })
    .where(eq(videos.id, id))
    .returning({ id: videos.id });
  if (updated.length === 0) throw new NotFoundError("Video");
}

/** Records that an editor checked the video and its metadata today. */
export async function markVideoReviewed(db: AnyPgDatabase, id: string, at: Date = new Date()) {
  const updated = await db
    .update(videos)
    .set({ lastReviewedAt: at })
    .where(eq(videos.id, id))
    .returning({ id: videos.id });
  if (updated.length === 0) throw new NotFoundError("Video");
}
