/**
 * Read-side data access for the public catalogue.
 *
 * Every function takes the database as its first argument so it can run against
 * PGlite in tests. Only `published` videos appear in listings; the detail page
 * also resolves `unavailable` videos so old links still lead to the source.
 */
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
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
import { PAGE_SIZE, type BrowseFilters, type SortKey } from "@/lib/search/filters";
import { buildPrefixTsQuery } from "@/lib/search/tsquery";
import { DURATION_BUCKETS, type VideoStatus } from "@/lib/taxonomy/controlled-values";
import { youTubeThumbnailUrl } from "@/lib/youtube";
import type {
  CategorySummary,
  FilterOptions,
  SearchResult,
  TaxonomyRef,
  VideoCardData,
  VideoDetail,
} from "./types";

const PUBLIC_STATUS: VideoStatus = "published";
const DETAIL_STATUSES: VideoStatus[] = ["published", "unavailable"];
const CARD_TAG_LIMIT = 3;

// ---------------------------------------------------------------------------
// Search document
// ---------------------------------------------------------------------------

/**
 * Full-text document for a video, built at query time from the video, its
 * channel, taxonomy and chapters. Weights: title A; tags and categories B;
 * summary, creator, DAWs and plugins C; chapters D.
 *
 * Computing it per query is fine for a curated library of hundreds of videos.
 * If the library grows large, persist it in an indexed column maintained on save.
 */
const searchDocument = sql`(
  setweight(to_tsvector('english', ${videos.title}), 'A') ||
  setweight(to_tsvector('english',
    coalesce((select string_agg(t.name, ' ') from video_tags vt join tags t on t.id = vt.tag_id where vt.video_id = ${videos.id}), '') || ' ' ||
    coalesce((select string_agg(c.name, ' ') from video_categories vc join categories c on c.id = vc.category_id where vc.video_id = ${videos.id} and c.is_active), '')
  ), 'B') ||
  setweight(to_tsvector('english',
    coalesce(${videos.editorialSummary}, '') || ' ' || ${channels.name} || ' ' ||
    coalesce((select string_agg(d.name, ' ') from video_daws vd join daws d on d.id = vd.daw_id where vd.video_id = ${videos.id}), '') || ' ' ||
    coalesce((select string_agg(p.name, ' ') from video_plugins vp join plugins p on p.id = vp.plugin_id where vp.video_id = ${videos.id}), '')
  ), 'C') ||
  setweight(to_tsvector('english',
    coalesce((select string_agg(ch.title || ' ' || coalesce(ch.description, ''), ' ') from chapters ch where ch.video_id = ${videos.id}), '')
  ), 'D')
)`;

// ---------------------------------------------------------------------------
// Conditions
// ---------------------------------------------------------------------------

/** Correlated EXISTS over a join table, e.g. "video has a DAW whose slug is in (...)". */
function linkedTo(db: AnyPgDatabase, link: "category" | "tag" | "daw" | "plugin", condition: SQL): SQL {
  const one = { one: sql`1` };
  switch (link) {
    case "category":
      return exists(
        db
          .select(one)
          .from(videoCategories)
          .innerJoin(categories, eq(categories.id, videoCategories.categoryId))
          .where(and(eq(videoCategories.videoId, videos.id), eq(categories.isActive, true), condition)),
      );
    case "tag":
      return exists(
        db
          .select(one)
          .from(videoTags)
          .innerJoin(tags, eq(tags.id, videoTags.tagId))
          .where(and(eq(videoTags.videoId, videos.id), condition)),
      );
    case "daw":
      return exists(
        db
          .select(one)
          .from(videoDaws)
          .innerJoin(daws, eq(daws.id, videoDaws.dawId))
          .where(and(eq(videoDaws.videoId, videos.id), condition)),
      );
    case "plugin":
      return exists(
        db
          .select(one)
          .from(videoPlugins)
          .innerJoin(plugins, eq(plugins.id, videoPlugins.pluginId))
          .where(and(eq(videoPlugins.videoId, videos.id), condition)),
      );
  }
}

function buildConditions(db: AnyPgDatabase, filters: BrowseFilters, tsQuery: string | null): SQL[] {
  const conditions: SQL[] = [eq(videos.status, PUBLIC_STATUS)];

  if (filters.category) {
    conditions.push(linkedTo(db, "category", eq(categories.slug, filters.category)));
  }
  if (filters.tag) conditions.push(linkedTo(db, "tag", eq(tags.slug, filters.tag)));
  if (filters.daw.length) conditions.push(linkedTo(db, "daw", inArray(daws.slug, filters.daw)));
  if (filters.plugin.length) {
    conditions.push(linkedTo(db, "plugin", inArray(plugins.slug, filters.plugin)));
  }
  if (filters.difficulty.length) conditions.push(inArray(videos.difficulty, filters.difficulty));
  if (filters.videoType.length) conditions.push(inArray(videos.videoType, filters.videoType));
  if (filters.language.length) conditions.push(inArray(videos.language, filters.language));
  if (filters.resource.length) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(videoResources)
          .where(
            and(eq(videoResources.videoId, videos.id), inArray(videoResources.type, filters.resource)),
          ),
      ),
    );
  }
  if (filters.duration.length) {
    const ranges = DURATION_BUCKETS.filter((b) => filters.duration.includes(b.key)).map((b) =>
      b.max === null
        ? gte(videos.durationSeconds, b.min)
        : and(gte(videos.durationSeconds, b.min), lt(videos.durationSeconds, b.max)),
    );
    const anyRange = or(...ranges);
    if (anyRange) conditions.push(anyRange);
  }
  if (tsQuery) {
    conditions.push(sql`${searchDocument} @@ to_tsquery('english', ${tsQuery})`);
  }
  return conditions;
}

function buildOrder(sort: SortKey, tsQuery: string | null): SQL[] {
  const tieBreak = [desc(videos.createdAt), asc(videos.id)];
  switch (sort) {
    case "relevance":
      return tsQuery
        ? [sql`ts_rank(${searchDocument}, to_tsquery('english', ${tsQuery})) desc`, ...tieBreak]
        : tieBreak;
    case "title":
      return [sql`lower(${videos.title}) asc`, ...tieBreak];
    case "duration-asc":
      return [sql`${videos.durationSeconds} asc nulls last`, ...tieBreak];
    case "duration-desc":
      return [sql`${videos.durationSeconds} desc nulls last`, ...tieBreak];
    case "recent":
    default:
      return tieBreak;
  }
}

// ---------------------------------------------------------------------------
// Card hydration
// ---------------------------------------------------------------------------

const cardColumns = {
  id: videos.id,
  youtubeVideoId: videos.youtubeVideoId,
  title: videos.title,
  thumbnailUrl: videos.thumbnailUrl,
  channelName: channels.name,
  durationSeconds: videos.durationSeconds,
  difficulty: videos.difficulty,
};

type CardRow = {
  id: string;
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string | null;
  channelName: string;
  durationSeconds: number | null;
  difficulty: VideoCardData["difficulty"];
};

function groupBy<T extends { videoId: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.videoId);
    if (list) list.push(row);
    else map.set(row.videoId, [row]);
  }
  return map;
}

async function hydrateCards(db: AnyPgDatabase, rows: CardRow[]): Promise<VideoCardData[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [categoryRows, tagRows, dawRows, pluginRows] = await Promise.all([
    db
      .select({
        videoId: videoCategories.videoId,
        name: categories.name,
        slug: categories.slug,
      })
      .from(videoCategories)
      .innerJoin(categories, eq(categories.id, videoCategories.categoryId))
      .where(and(inArray(videoCategories.videoId, ids), eq(categories.isActive, true)))
      .orderBy(desc(videoCategories.isPrimary), asc(categories.sortOrder)),
    db
      .select({ videoId: videoTags.videoId, name: tags.name, slug: tags.slug })
      .from(videoTags)
      .innerJoin(tags, eq(tags.id, videoTags.tagId))
      .where(inArray(videoTags.videoId, ids))
      .orderBy(asc(tags.name)),
    db
      .select({ videoId: videoDaws.videoId, name: daws.name })
      .from(videoDaws)
      .innerJoin(daws, eq(daws.id, videoDaws.dawId))
      .where(inArray(videoDaws.videoId, ids))
      .orderBy(asc(daws.sortOrder)),
    db
      .select({ videoId: videoPlugins.videoId, name: plugins.name })
      .from(videoPlugins)
      .innerJoin(plugins, eq(plugins.id, videoPlugins.pluginId))
      .where(inArray(videoPlugins.videoId, ids))
      .orderBy(asc(plugins.sortOrder)),
  ]);

  const byCategory = groupBy(categoryRows);
  const byTag = groupBy(tagRows);
  const byDaw = groupBy(dawRows);
  const byPlugin = groupBy(pluginRows);

  return rows.map((row) => {
    const primary = byCategory.get(row.id)?.[0];
    return {
      ...row,
      thumbnailUrl: row.thumbnailUrl ?? youTubeThumbnailUrl(row.youtubeVideoId),
      primaryCategory: primary ? { name: primary.name, slug: primary.slug } : null,
      tags: (byTag.get(row.id) ?? [])
        .slice(0, CARD_TAG_LIMIT)
        .map(({ name, slug }) => ({ name, slug })),
      daws: (byDaw.get(row.id) ?? []).map((d) => d.name),
      plugins: (byPlugin.get(row.id) ?? []).map((p) => p.name),
    };
  });
}

// ---------------------------------------------------------------------------
// Public queries
// ---------------------------------------------------------------------------

export async function searchVideos(
  db: AnyPgDatabase,
  filters: BrowseFilters,
  pageSize: number = PAGE_SIZE,
): Promise<SearchResult> {
  const tsQuery = filters.q ? buildPrefixTsQuery(filters.q) : null;
  // A query with no searchable characters (e.g. "&&&") matches nothing rather than everything.
  if (filters.q && !tsQuery) {
    return { items: [], total: 0, page: filters.page, pageSize, pageCount: 0 };
  }

  const where = and(...buildConditions(db, filters, tsQuery));

  const [rows, [{ total }]] = await Promise.all([
    db
      .select(cardColumns)
      .from(videos)
      .innerJoin(channels, eq(channels.id, videos.channelId))
      .where(where)
      .orderBy(...buildOrder(filters.sort, tsQuery))
      .limit(pageSize)
      .offset((filters.page - 1) * pageSize),
    db
      .select({ total: count() })
      .from(videos)
      .innerJoin(channels, eq(channels.id, videos.channelId))
      .where(where),
  ]);

  return {
    items: await hydrateCards(db, rows),
    total,
    page: filters.page,
    pageSize,
    pageCount: Math.ceil(total / pageSize),
  };
}

export async function listRecentVideos(db: AnyPgDatabase, limit = 8): Promise<VideoCardData[]> {
  const rows = await db
    .select(cardColumns)
    .from(videos)
    .innerJoin(channels, eq(channels.id, videos.channelId))
    .where(eq(videos.status, PUBLIC_STATUS))
    .orderBy(desc(videos.createdAt), asc(videos.id))
    .limit(limit);
  return hydrateCards(db, rows);
}

export async function listFeaturedVideos(db: AnyPgDatabase, limit = 4): Promise<VideoCardData[]> {
  const rows = await db
    .select(cardColumns)
    .from(videos)
    .innerJoin(channels, eq(channels.id, videos.channelId))
    .where(and(eq(videos.status, PUBLIC_STATUS), eq(videos.isFeatured, true)))
    .orderBy(desc(videos.updatedAt), asc(videos.id))
    .limit(limit);
  return hydrateCards(db, rows);
}

export async function listCategories(db: AnyPgDatabase): Promise<CategorySummary[]> {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      groupKey: categories.groupKey,
      // Outer column written out in full: Drizzle omits the table name in single-table
      // selects, which would make "id" resolve to videos.id inside the subquery.
      videoCount: sql<number>`(
        select count(*) from video_categories vc
        join videos v on v.id = vc.video_id
        where vc.category_id = "categories"."id" and v.status = ${PUBLIC_STATUS}
      )`.mapWith(Number),
    })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function getCategoryBySlug(
  db: AnyPgDatabase,
  slug: string,
): Promise<CategorySummary | null> {
  const all = await listCategories(db);
  return all.find((c) => c.slug === slug) ?? null;
}

export async function getFilterOptions(db: AnyPgDatabase): Promise<FilterOptions> {
  const [dawRows, pluginRows] = await Promise.all([
    db
      .select({ name: daws.name, slug: daws.slug })
      .from(daws)
      .orderBy(asc(daws.sortOrder), asc(daws.name)),
    db
      .select({ name: plugins.name, slug: plugins.slug })
      .from(plugins)
      .orderBy(asc(plugins.sortOrder), asc(plugins.name)),
  ]);
  return { daws: dawRows, plugins: pluginRows };
}

export async function getTagBySlug(db: AnyPgDatabase, slug: string): Promise<TaxonomyRef | null> {
  const [row] = await db
    .select({ name: tags.name, slug: tags.slug })
    .from(tags)
    .where(eq(tags.slug, slug))
    .limit(1);
  return row ?? null;
}

export async function getVideoDetail(
  db: AnyPgDatabase,
  youtubeVideoId: string,
): Promise<VideoDetail | null> {
  const [video] = await db
    .select({
      id: videos.id,
      youtubeVideoId: videos.youtubeVideoId,
      title: videos.title,
      url: videos.url,
      thumbnailUrl: videos.thumbnailUrl,
      editorialSummary: videos.editorialSummary,
      durationSeconds: videos.durationSeconds,
      publishedAt: videos.publishedAt,
      language: videos.language,
      difficulty: videos.difficulty,
      videoType: videos.videoType,
      status: videos.status,
      embedAllowed: videos.embedAllowed,
      lastReviewedAt: videos.lastReviewedAt,
      channelName: channels.name,
      channelUrl: channels.channelUrl,
    })
    .from(videos)
    .innerJoin(channels, eq(channels.id, videos.channelId))
    .where(and(eq(videos.youtubeVideoId, youtubeVideoId), inArray(videos.status, DETAIL_STATUSES)))
    .limit(1);
  if (!video) return null;

  const [categoryRows, tagRows, dawRows, pluginRows, chapterRows, resourceRows] = await Promise.all([
    db
      .select({ name: categories.name, slug: categories.slug })
      .from(videoCategories)
      .innerJoin(categories, eq(categories.id, videoCategories.categoryId))
      .where(and(eq(videoCategories.videoId, video.id), eq(categories.isActive, true)))
      .orderBy(desc(videoCategories.isPrimary), asc(categories.sortOrder)),
    db
      .select({ name: tags.name, slug: tags.slug })
      .from(videoTags)
      .innerJoin(tags, eq(tags.id, videoTags.tagId))
      .where(eq(videoTags.videoId, video.id))
      .orderBy(asc(tags.name)),
    db
      .select({ name: daws.name, slug: daws.slug })
      .from(videoDaws)
      .innerJoin(daws, eq(daws.id, videoDaws.dawId))
      .where(eq(videoDaws.videoId, video.id))
      .orderBy(asc(daws.sortOrder)),
    db
      .select({ name: plugins.name, slug: plugins.slug })
      .from(videoPlugins)
      .innerJoin(plugins, eq(plugins.id, videoPlugins.pluginId))
      .where(eq(videoPlugins.videoId, video.id))
      .orderBy(asc(plugins.sortOrder)),
    db
      .select({
        id: chapters.id,
        title: chapters.title,
        startSeconds: chapters.startSeconds,
        endSeconds: chapters.endSeconds,
        description: chapters.description,
      })
      .from(chapters)
      .where(eq(chapters.videoId, video.id))
      .orderBy(asc(chapters.sortOrder), asc(chapters.startSeconds)),
    db
      .select({ type: videoResources.type, url: videoResources.url, label: videoResources.label })
      .from(videoResources)
      .where(eq(videoResources.videoId, video.id))
      .orderBy(asc(videoResources.createdAt)),
  ]);

  const { channelName, channelUrl, ...rest } = video;
  return {
    ...rest,
    language: rest.language as VideoDetail["language"],
    thumbnailUrl: rest.thumbnailUrl ?? youTubeThumbnailUrl(rest.youtubeVideoId),
    channel: { name: channelName, channelUrl },
    categories: categoryRows,
    tags: tagRows,
    daws: dawRows,
    plugins: pluginRows,
    chapters: chapterRows,
    resources: resourceRows,
  };
}

/**
 * Published videos that share tags or categories with the given video.
 * Score: 2 per shared tag + 1 per shared category. Editorially neutral:
 * no view counts or external popularity signals.
 */
export async function getRelatedVideos(
  db: AnyPgDatabase,
  videoId: string,
  limit = 4,
): Promise<VideoCardData[]> {
  const score = sql<number>`(
    2 * (select count(*) from video_tags vt
         where vt.video_id = ${videos.id}
           and vt.tag_id in (select vt2.tag_id from video_tags vt2 where vt2.video_id = ${videoId}))
    + (select count(*) from video_categories vc
         where vc.video_id = ${videos.id}
           and vc.category_id in (select vc2.category_id from video_categories vc2 where vc2.video_id = ${videoId}))
  )`;

  const rows = await db
    .select(cardColumns)
    .from(videos)
    .innerJoin(channels, eq(channels.id, videos.channelId))
    .where(and(eq(videos.status, PUBLIC_STATUS), ne(videos.id, videoId), sql`${score} > 0`))
    .orderBy(sql`${score} desc`, desc(videos.createdAt), asc(videos.id))
    .limit(limit);
  return hydrateCards(db, rows);
}
