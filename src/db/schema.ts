import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  DIFFICULTIES,
  LEARNING_PATH_STATUSES,
  RESOURCE_TYPES,
  VIDEO_STATUSES,
  VIDEO_TYPES,
} from "../lib/taxonomy/controlled-values";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const difficultyEnum = pgEnum("difficulty", DIFFICULTIES);
export const videoTypeEnum = pgEnum("video_type", VIDEO_TYPES);
export const videoStatusEnum = pgEnum("video_status", VIDEO_STATUSES);
export const learningPathStatusEnum = pgEnum("learning_path_status", LEARNING_PATH_STATUSES);
export const resourceTypeEnum = pgEnum("resource_type", RESOURCE_TYPES);

// ---------------------------------------------------------------------------
// Shared column helpers
// ---------------------------------------------------------------------------

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Creators
// ---------------------------------------------------------------------------

export const channels = pgTable(
  "channels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    youtubeChannelId: text("youtube_channel_id"),
    channelUrl: text("channel_url").notNull(),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Unique when known; Postgres allows many NULLs in a unique index.
    uniqueIndex("channels_youtube_channel_id_key").on(t.youtubeChannelId),
    index("channels_name_idx").on(t.name),
  ],
);

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    /** Optional grouping for navigation, e.g. "rhythm-low-end". */
    groupKey: text("group_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("categories_slug_key").on(t.slug),
    index("categories_sort_idx").on(t.isActive, t.sortOrder),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("tags_slug_key").on(t.slug)],
);

export const daws = pgTable(
  "daws",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("daws_slug_key").on(t.slug)],
);

export const plugins = pgTable(
  "plugins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("plugins_slug_key").on(t.slug)],
);

// ---------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------

export const videos = pgTable(
  "videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    youtubeVideoId: text("youtube_video_id").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "restrict" }),
    editorialSummary: text("editorial_summary"),
    description: text("description"),
    durationSeconds: integer("duration_seconds"),
    publishedAt: date("published_at"),
    /** ISO 639-1 code or "other"; validated in the application layer. */
    language: text("language"),
    difficulty: difficultyEnum("difficulty"),
    videoType: videoTypeEnum("video_type"),
    status: videoStatusEnum("status").notNull().default("draft"),
    /** Editors can turn this off when YouTube embedding is disabled; the page then links out. */
    embedAllowed: boolean("embed_allowed").notNull().default(true),
    /** Editorially selected for the Discover page. */
    isFeatured: boolean("is_featured").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("videos_youtube_video_id_key").on(t.youtubeVideoId),
    index("videos_channel_idx").on(t.channelId),
    index("videos_status_created_idx").on(t.status, t.createdAt),
    check("videos_youtube_video_id_format", sql`${t.youtubeVideoId} ~ '^[A-Za-z0-9_-]{11}$'`),
    check(
      "videos_duration_non_negative",
      sql`${t.durationSeconds} IS NULL OR ${t.durationSeconds} >= 0`,
    ),
  ],
);

export const videoResources = pgTable(
  "video_resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    type: resourceTypeEnum("type").notNull(),
    /** Only links the creator explicitly provides. */
    url: text("url"),
    label: text("label"),
    createdAt: createdAt(),
  },
  (t) => [index("video_resources_video_idx").on(t.videoId)],
);

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startSeconds: integer("start_seconds").notNull(),
    endSeconds: integer("end_seconds"),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("chapters_video_sort_idx").on(t.videoId, t.sortOrder),
    check("chapters_start_non_negative", sql`${t.startSeconds} >= 0`),
    check(
      "chapters_end_after_start",
      sql`${t.endSeconds} IS NULL OR ${t.endSeconds} > ${t.startSeconds}`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Join tables
// ---------------------------------------------------------------------------

export const videoCategories = pgTable(
  "video_categories",
  {
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    /** Marks the category shown first on cards. */
    isPrimary: boolean("is_primary").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.videoId, t.categoryId] }),
    index("video_categories_category_idx").on(t.categoryId),
  ],
);

export const videoTags = pgTable(
  "video_tags",
  {
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.videoId, t.tagId] }), index("video_tags_tag_idx").on(t.tagId)],
);

export const videoDaws = pgTable(
  "video_daws",
  {
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    dawId: uuid("daw_id")
      .notNull()
      .references(() => daws.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.videoId, t.dawId] }), index("video_daws_daw_idx").on(t.dawId)],
);

export const videoPlugins = pgTable(
  "video_plugins",
  {
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    pluginId: uuid("plugin_id")
      .notNull()
      .references(() => plugins.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.videoId, t.pluginId] }),
    index("video_plugins_plugin_idx").on(t.pluginId),
  ],
);

// ---------------------------------------------------------------------------
// Learning paths
// ---------------------------------------------------------------------------

export const learningPaths = pgTable(
  "learning_paths",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    coverImageUrl: text("cover_image_url"),
    status: learningPathStatusEnum("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("learning_paths_slug_key").on(t.slug)],
);

export const learningPathItems = pgTable(
  "learning_path_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learningPathId: uuid("learning_path_id")
      .notNull()
      .references(() => learningPaths.id, { onDelete: "cascade" }),
    /** A step can point to a specific video... */
    videoId: uuid("video_id").references(() => videos.id, { onDelete: "set null" }),
    /** ...or to a category (e.g. "Step 2: Rolling Basslines"), or be purely explanatory. */
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    title: text("title"),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("learning_path_items_path_sort_idx").on(t.learningPathId, t.sortOrder)],
);

// ---------------------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------------------

export type Channel = typeof channels.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Tag = typeof tags.$inferSelect;
export type Daw = typeof daws.$inferSelect;
export type Plugin = typeof plugins.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type NewVideo = typeof videos.$inferInsert;
export type Chapter = typeof chapters.$inferSelect;
export type VideoResource = typeof videoResources.$inferSelect;
export type LearningPath = typeof learningPaths.$inferSelect;
export type LearningPathItem = typeof learningPathItems.$inferSelect;
